import { prisma } from '../lib/prisma'
import { adicionarMeses, dataParaISO, hojeISO } from '../lib/datas'
import { arredondar } from '../lib/http'

/**
 * ============================================================
 * REGRAS DE NEGÓCIO DO FIADO
 * ============================================================
 * 1) O acréscimo (juros) é definido por FAIXA DE PARCELAS, configurável pelo
 *    gerente na tela Configurações. Padrão:
 *      1 a 2 parcelas  -> 10%
 *      3 a 4 parcelas  -> 15%
 *      5 ou mais       -> 20%
 * 2) valorComJuros = valorOriginal * (1 + taxa/100).
 * 3) As parcelas são iguais, com centavos truncados; a ÚLTIMA parcela absorve
 *    a diferença de arredondamento para que a soma bata exatamente com o total.
 * 4) Vencimentos são mensais a partir da data da primeira parcela (ex.: primeira
 *    em 10/03 -> 10/04, 10/05...). Meses sem o dia (31/01) são ajustados para o
 *    último dia do mês (28/02).
 * 5) O status NUNCA é gravado no banco: é derivado das parcelas para não ficar
 *    desatualizado. Regra:
 *      - todas pagas                  -> "pago"
 *      - alguma não paga já venceu    -> "atrasado"
 *      - caso contrário               -> "pendente"
 *    Uma parcela vence no fim do seu dia de vencimento (só atrasa no dia seguinte).
 * 6) O vendedor só pode dar baixa em parcelas de fiados das SUAS vendas; o
 *    gerente pode dar baixa em qualquer uma e também desfazer uma baixa.
 * ============================================================
 */

export interface FaixaJuros {
  min: number
  max: number
  taxa: number
}

export const TAXAS_PADRAO: FaixaJuros[] = [
  { min: 1, max: 2, taxa: 10 },
  { min: 3, max: 4, taxa: 15 },
  { min: 5, max: 999, taxa: 20 },
]

export const CHAVE_TAXAS = 'taxas_juros'
export const CHAVE_ESTOQUE_MINIMO = 'estoque_minimo_padrao'

function normalizarFaixas(valor: unknown): FaixaJuros[] | null {
  if (!Array.isArray(valor)) return null
  const faixas: FaixaJuros[] = []
  for (const item of valor) {
    if (
      typeof item !== 'object' ||
      item === null ||
      typeof (item as FaixaJuros).min !== 'number' ||
      typeof (item as FaixaJuros).max !== 'number' ||
      typeof (item as FaixaJuros).taxa !== 'number'
    ) {
      return null
    }
    faixas.push({
      min: (item as FaixaJuros).min,
      max: (item as FaixaJuros).max,
      taxa: (item as FaixaJuros).taxa,
    })
  }
  return faixas
}

/**
 * Valida se as faixas cobrem 1..∞ sem buracos nem sobreposição.
 * Exigimos que a primeira comece em 1 e que cada faixa comece onde a anterior
 * terminou. Isso evita parcelas sem taxa cadastrada.
 */
export function validarFaixas(faixas: FaixaJuros[]): string | null {
  if (!faixas.length) return 'Cadastre pelo menos uma faixa de juros.'
  if (faixas[0].min !== 1) return 'A primeira faixa deve começar em 1 parcela.'

  for (let i = 0; i < faixas.length; i++) {
    const f = faixas[i]
    if (!Number.isInteger(f.min) || !Number.isInteger(f.max)) {
      return 'As quantidades de parcelas devem ser números inteiros.'
    }
    if (f.min < 1) return 'A faixa deve começar em 1 parcela ou mais.'
    if (f.max < f.min) return 'O fim da faixa não pode ser menor que o início.'
    if (f.taxa < 0 || f.taxa > 100) return 'A taxa deve estar entre 0% e 100%.'
    if (i > 0 && f.min !== faixas[i - 1].max + 1) {
      return 'As faixas não podem ter buracos nem sobreposição.'
    }
  }
  return null
}

export async function obterFaixasJuros(): Promise<FaixaJuros[]> {
  const config = await prisma.configuracao.findUnique({
    where: { chave: CHAVE_TAXAS },
  })
  if (!config) return TAXAS_PADRAO
  try {
    const faixas = normalizarFaixas(JSON.parse(config.valor))
    if (!faixas || validarFaixas(faixas)) return TAXAS_PADRAO
    return faixas.sort((a, b) => a.min - b.min)
  } catch {
    return TAXAS_PADRAO
  }
}

export async function obterEstoqueMinimoPadrao(): Promise<number> {
  const config = await prisma.configuracao.findUnique({
    where: { chave: CHAVE_ESTOQUE_MINIMO },
  })
  const valor = config ? Number(config.valor) : NaN
  return Number.isInteger(valor) && valor >= 0 ? valor : 3
}

/** Retorna a taxa (%) aplicável à quantidade de parcelas. */
export function taxaParaParcelas(
  faixas: FaixaJuros[],
  numParcelas: number,
): number {
  const faixa = faixas.find(
    (f) => numParcelas >= f.min && numParcelas <= f.max,
  )
  return faixa?.taxa ?? 0
}

export interface ParcelaCalculada {
  numero: number
  valor: number
  dataVencimento: string // YYYY-MM-DD
}

export interface SimulacaoFiado {
  taxaJuros: number
  valorOriginal: number
  valorComJuros: number
  valorParcela: number
  parcelas: ParcelaCalculada[]
}

/**
 * Calcula juros + parcelas. Usado tanto na PRÉVIA (tela de venda) quanto na
 * gravação efetiva da venda fiada, garantindo consistência.
 */
export function calcularFiado(
  valorOriginal: number,
  numParcelas: number,
  primeiraParcela: string,
  faixas: FaixaJuros[],
): SimulacaoFiado {
  const taxaJuros = taxaParaParcelas(faixas, numParcelas)
  const valorComJuros = arredondar(valorOriginal * (1 + taxaJuros / 100))

  // Trunca cada parcela em centavos e joga a sobra na última.
  const base = Math.floor((valorComJuros / numParcelas) * 100) / 100
  const parcelas: ParcelaCalculada[] = []
  let acumulado = 0
  for (let i = 0; i < numParcelas; i++) {
    const ultima = i === numParcelas - 1
    const valor = ultima ? arredondar(valorComJuros - acumulado) : base
    acumulado = arredondar(acumulado + valor)
    parcelas.push({
      numero: i + 1,
      valor,
      dataVencimento: adicionarMeses(primeiraParcela, i),
    })
  }

  return {
    taxaJuros,
    valorOriginal: arredondar(valorOriginal),
    valorComJuros,
    valorParcela: parcelas[0]?.valor ?? 0,
    parcelas,
  }
}

/**
 * Parcelas de um fiado SEM juros. O valor total é o combinado no momento da
 * venda (o gerente/vendedor pode aumentar o preço no fiado).
 */
export interface ParcelasFiado {
  valorTotal: number
  valorParcela: number
  parcelas: ParcelaCalculada[]
}

export function calcularParcelas(
  valorTotal: number,
  numParcelas: number,
  primeiraParcela: string,
): ParcelasFiado {
  const total = arredondar(valorTotal)
  const base = Math.floor((total / numParcelas) * 100) / 100
  const parcelas: ParcelaCalculada[] = []
  let acumulado = 0
  for (let i = 0; i < numParcelas; i++) {
    const ultima = i === numParcelas - 1
    const valor = ultima ? arredondar(total - acumulado) : base
    acumulado = arredondar(acumulado + valor)
    parcelas.push({
      numero: i + 1,
      valor,
      dataVencimento: adicionarMeses(primeiraParcela, i),
    })
  }
  return {
    valorTotal: total,
    valorParcela: parcelas[0]?.valor ?? 0,
    parcelas,
  }
}

export interface ParcelaResumo {
  valor: number
  pago: boolean
  dataVencimento: Date
}

export type StatusFiado = 'pendente' | 'pago' | 'atrasado'

/** Deriva o status a partir das parcelas (nunca é persistido). */
export function statusFiado(
  parcelas: ParcelaResumo[],
  hoje = hojeISO(),
): StatusFiado {
  if (!parcelas.length) return 'pendente'
  if (parcelas.every((p) => p.pago)) return 'pago'
  const temVencida = parcelas.some(
    (p) => !p.pago && dataParaISO(p.dataVencimento) < hoje,
  )
  return temVencida ? 'atrasado' : 'pendente'
}

export interface ResumoFiado {
  status: StatusFiado
  totalPago: number
  saldo: number
  proximoVencimento: Date | null
  parcelasPagas: number
  parcelasVencidas: number
}

/** Totais e contadores usados nos cards e relatórios. */
export function resumoFiado(
  parcelas: ParcelaResumo[],
  hoje = hojeISO(),
): ResumoFiado {
  const abertas = parcelas.filter((p) => !p.pago)
  const proximo = abertas
    .map((p) => p.dataVencimento)
    .sort((a, b) => a.getTime() - b.getTime())[0]

  return {
    status: statusFiado(parcelas, hoje),
    totalPago: arredondar(
      parcelas.filter((p) => p.pago).reduce((s, p) => s + p.valor, 0),
    ),
    saldo: arredondar(abertas.reduce((s, p) => s + p.valor, 0)),
    proximoVencimento: proximo ?? null,
    parcelasPagas: parcelas.filter((p) => p.pago).length,
    parcelasVencidas: abertas.filter(
      (p) => dataParaISO(p.dataVencimento) < hoje,
    ).length,
  }
}
