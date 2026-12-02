import { prisma } from '../lib/prisma'
import { arredondar } from '../lib/http'
import { resolverPeriodo } from '../lib/datas'

export type TipoModulo = 'perfume' | 'remedio'
export type TipoDespesa = TipoModulo | 'geral'

export interface ResumoFinanceiro {
  vendas: number
  unidades: number
  faturamento: number
  custoVendido: number
  lucroBruto: number
  despesas: number
  lucroLiquido: number
  margemBruta: number
  margemLiquida: number
  ticketMedio: number
  estoqueUnidades: number
  estoqueCusto: number
  estoqueVenda: number
  lucroPotencialEstoque: number
  fiadosAReceber: number
  fiadosAbertos: number
}

export interface ProdutoFinanceiro {
  id: string
  nome: string
  marca: string
  tipo: TipoModulo
  ativo: boolean
  quantidade: number
  faturamento: number
  custo: number
  lucro: number
  margem: number
  estoque: number
  estoqueCusto: number
  estoqueVenda: number
}

export interface DespesaFinanceira {
  id: string
  descricao: string
  categoria: string
  tipo: TipoDespesa
  valor: number
  data: string
}

export interface FinanceiroData {
  periodo: { de: string; ate: string }
  modulos: { perfume: ResumoFinanceiro; remedio: ResumoFinanceiro }
  total: ResumoFinanceiro
  despesasGerais: number
  despesas: DespesaFinanceira[]
  produtos: ProdutoFinanceiro[]
}

function resumoVazio(): ResumoFinanceiro {
  return {
    vendas: 0,
    unidades: 0,
    faturamento: 0,
    custoVendido: 0,
    lucroBruto: 0,
    despesas: 0,
    lucroLiquido: 0,
    margemBruta: 0,
    margemLiquida: 0,
    ticketMedio: 0,
    estoqueUnidades: 0,
    estoqueCusto: 0,
    estoqueVenda: 0,
    lucroPotencialEstoque: 0,
    fiadosAReceber: 0,
    fiadosAbertos: 0,
  }
}

function tipoDoProduto(tipo: string): TipoModulo {
  return tipo === 'remedio' ? 'remedio' : 'perfume'
}

function finalizarResumo(r: ResumoFinanceiro): ResumoFinanceiro {
  r.faturamento = arredondar(r.faturamento)
  r.custoVendido = arredondar(r.custoVendido)
  r.lucroBruto = arredondar(r.faturamento - r.custoVendido)
  r.despesas = arredondar(r.despesas)
  r.lucroLiquido = arredondar(r.lucroBruto - r.despesas)
  r.margemBruta =
    r.faturamento > 0 ? arredondar((r.lucroBruto / r.faturamento) * 100) : 0
  r.margemLiquida =
    r.faturamento > 0 ? arredondar((r.lucroLiquido / r.faturamento) * 100) : 0
  r.ticketMedio = r.vendas > 0 ? arredondar(r.faturamento / r.vendas) : 0
  r.estoqueCusto = arredondar(r.estoqueCusto)
  r.estoqueVenda = arredondar(r.estoqueVenda)
  r.lucroPotencialEstoque = arredondar(r.estoqueVenda - r.estoqueCusto)
  r.fiadosAReceber = arredondar(r.fiadosAReceber)
  return r
}

function somarResumos(
  a: ResumoFinanceiro,
  b: ResumoFinanceiro,
): ResumoFinanceiro {
  return {
    vendas: a.vendas + b.vendas,
    unidades: a.unidades + b.unidades,
    faturamento: a.faturamento + b.faturamento,
    custoVendido: a.custoVendido + b.custoVendido,
    lucroBruto: a.lucroBruto + b.lucroBruto,
    despesas: a.despesas + b.despesas,
    lucroLiquido: a.lucroLiquido + b.lucroLiquido,
    margemBruta: 0,
    margemLiquida: 0,
    ticketMedio: 0,
    estoqueUnidades: a.estoqueUnidades + b.estoqueUnidades,
    estoqueCusto: a.estoqueCusto + b.estoqueCusto,
    estoqueVenda: a.estoqueVenda + b.estoqueVenda,
    lucroPotencialEstoque:
      a.lucroPotencialEstoque + b.lucroPotencialEstoque,
    fiadosAReceber: a.fiadosAReceber + b.fiadosAReceber,
    fiadosAbertos: a.fiadosAbertos + b.fiadosAbertos,
  }
}

/**
 * Relatório financeiro consolidado de perfumes e remédios.
 *
 * - Faturamento = soma de valorTotal das vendas do período.
 * - Custo vendido (CMV) = custoUnitario * quantidade das vendas do período.
 * - Lucro bruto = faturamento - custo vendido.
 * - Despesas = gastos lançados pelo gerente no período (por módulo ou gerais).
 * - Lucro líquido = lucro bruto - despesas.
 * - Capital em estoque = precoCusto * estoque atual dos produtos ativos.
 */
export async function gerarFinanceiro(
  deParam?: string,
  ateParam?: string,
): Promise<FinanceiroData> {
  const periodo = resolverPeriodo(deParam, ateParam)

  const [vendas, produtos, despesas, fiados] = await Promise.all([
    prisma.venda.findMany({
      where: { dataVenda: { gte: periodo.inicio, lt: periodo.fim } },
      include: {
        produto: { select: { id: true, nome: true, marca: true, tipo: true } },
      },
    }),
    prisma.produto.findMany({ orderBy: [{ nome: 'asc' }, { marca: 'asc' }] }),
    prisma.despesa.findMany({
      where: { data: { gte: periodo.inicio, lt: periodo.fim } },
      orderBy: [{ data: 'desc' }, { criadoEm: 'desc' }],
    }),
    prisma.fiado.findMany({
      include: {
        parcelas: true,
        venda: { include: { produto: { select: { tipo: true } } } },
      },
    }),
  ])

  const modulos = { perfume: resumoVazio(), remedio: resumoVazio() }

  const mapaProdutos = new Map<string, ProdutoFinanceiro>()
  for (const produto of produtos) {
    mapaProdutos.set(produto.id, {
      id: produto.id,
      nome: produto.nome,
      marca: produto.marca,
      tipo: tipoDoProduto(produto.tipo),
      ativo: produto.ativo,
      quantidade: 0,
      faturamento: 0,
      custo: 0,
      lucro: 0,
      margem: 0,
      estoque: produto.estoque,
      estoqueCusto: arredondar(produto.precoCusto * produto.estoque),
      estoqueVenda: arredondar(produto.precoVenda * produto.estoque),
    })

    // Capital parado considera somente itens ativos.
    if (produto.ativo) {
      const resumo = modulos[tipoDoProduto(produto.tipo)]
      resumo.estoqueUnidades += produto.estoque
      resumo.estoqueCusto += produto.precoCusto * produto.estoque
      resumo.estoqueVenda += produto.precoVenda * produto.estoque
    }
  }

  for (const venda of vendas) {
    const tipo = tipoDoProduto(venda.produto.tipo)
    const resumo = modulos[tipo]
    const custo = venda.custoUnitario * venda.quantidade

    resumo.vendas += 1
    resumo.unidades += venda.quantidade
    resumo.faturamento += venda.valorTotal
    resumo.custoVendido += custo

    const item = mapaProdutos.get(venda.produtoId)
    if (item) {
      item.quantidade += venda.quantidade
      item.faturamento += venda.valorTotal
      item.custo += custo
    }
  }

  let despesasGerais = 0
  for (const despesa of despesas) {
    if (despesa.tipo === 'geral') {
      despesasGerais += despesa.valor
      continue
    }
    modulos[tipoDoProduto(despesa.tipo)].despesas += despesa.valor
  }

  for (const fiado of fiados) {
    const saldo = fiado.parcelas
      .filter((p) => !p.pago)
      .reduce((soma, p) => soma + p.valor, 0)
    if (saldo <= 0) continue
    const resumo = modulos[tipoDoProduto(fiado.venda.produto.tipo)]
    resumo.fiadosAReceber += saldo
    resumo.fiadosAbertos += 1
  }

  finalizarResumo(modulos.perfume)
  finalizarResumo(modulos.remedio)

  const total = somarResumos(modulos.perfume, modulos.remedio)
  total.despesas = arredondar(total.despesas + despesasGerais)
  finalizarResumo(total)

  const listaProdutos = [...mapaProdutos.values()]
    .filter((p) => p.ativo || p.quantidade > 0)
    .map((p) => ({
      ...p,
      faturamento: arredondar(p.faturamento),
      custo: arredondar(p.custo),
      lucro: arredondar(p.faturamento - p.custo),
      margem:
        p.faturamento > 0
          ? arredondar(((p.faturamento - p.custo) / p.faturamento) * 100)
          : 0,
    }))
    .sort(
      (a, b) =>
        b.faturamento - a.faturamento || a.nome.localeCompare(b.nome),
    )

  return {
    periodo: { de: periodo.de, ate: periodo.ate },
    modulos,
    total,
    despesasGerais: arredondar(despesasGerais),
    despesas: despesas.map((d) => ({
      id: d.id,
      descricao: d.descricao,
      categoria: d.categoria,
      tipo:
        d.tipo === 'perfume' || d.tipo === 'remedio' ? d.tipo : 'geral',
      valor: arredondar(d.valor),
      data: d.data.toISOString(),
    })),
    produtos: listaProdutos,
  }
}
