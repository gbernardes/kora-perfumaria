import { HttpError } from './http'

/**
 * O sistema trabalha com o fuso de Brasília (UTC-3, sem horário de verão desde 2019).
 * O banco guarda instantes UTC; as consultas por período são convertidas para
 * início/fim do dia no horário local para que "hoje" signifique o dia do usuário.
 */
export const FUSO_BR = 'America/Sao_Paulo'
const OFFSET_BR = '-03:00'
const UM_DIA_MS = 24 * 60 * 60 * 1000

/** Data de hoje no Brasil, no formato YYYY-MM-DD. */
export function hojeISO(): string {
  return new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

/** Converte "YYYY-MM-DD" em instante UTC correspondente a 00:00 em Brasília. */
export function inicioDoDia(dataISO: string): Date {
  return new Date(`${dataISO}T00:00:00${OFFSET_BR}`)
}

/** Limite exclusivo do dia (00:00 do dia seguinte em Brasília). */
export function fimDoDia(dataISO: string): Date {
  return new Date(inicioDoDia(dataISO).getTime() + UM_DIA_MS)
}

/** Valida uma data no formato YYYY-MM-DD (inclusive dia existente no calendário). */
export function dataISOValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
  const [ano, mes, dia] = valor.split('-').map(Number)
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  return (
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia
  )
}

/**
 * Soma meses a uma data "YYYY-MM-DD" mantendo o dia quando possível.
 * Ex.: 31/01 + 1 mês = 28/02 (ou 29/02 em ano bissexto). Regra usada para
 * gerar os vencimentos mensais das parcelas de fiado.
 */
export function adicionarMeses(dataISO: string, meses: number): string {
  const [ano, mes, dia] = dataISO.split('-').map(Number)
  const alvo = new Date(Date.UTC(ano, mes - 1 + meses, 1))
  const ultimoDia = new Date(
    Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0),
  ).getUTCDate()
  alvo.setUTCDate(Math.min(dia, ultimoDia))
  return alvo.toISOString().slice(0, 10)
}

/** Data (YYYY-MM-DD) de um instante, já no fuso do Brasil. */
export function dataParaISO(data: Date): string {
  const formatador = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO_BR,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return formatador.format(data)
}

/** Data brasileira dd/mm/aaaa. */
export function formatarDataBR(data: Date | string): string {
  const d = typeof data === 'string' ? new Date(data) : data
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO_BR,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

/** Data e hora brasileiras dd/mm/aaaa HH:mm. */
export function formatarDataHoraBR(data: Date | string): string {
  const d = typeof data === 'string' ? new Date(data) : data
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO_BR,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

/** Lista todas as datas YYYY-MM-DD entre duas datas, inclusive. */
export function listarDias(deISO: string, ateISO: string): string[] {
  const dias: string[] = []
  const fim = new Date(`${ateISO}T00:00:00Z`).getTime()
  let atual = new Date(`${deISO}T00:00:00Z`).getTime()
  while (atual <= fim) {
    dias.push(new Date(atual).toISOString().slice(0, 10))
    atual += UM_DIA_MS
  }
  return dias
}

export interface Periodo {
  de: string
  ate: string
  inicio: Date
  fim: Date
}

/**
 * Resolve o período informado na query.
 * Padrão: mês corrente. O fim é exclusivo (00:00 do dia seguinte ao "até").
 */
export function resolverPeriodo(
  deParam?: string,
  ateParam?: string,
): Periodo {
  const hoje = hojeISO()
  const de = deParam || `${hoje.slice(0, 8)}01`
  const ate = ateParam || hoje

  if (!dataISOValida(de) || !dataISOValida(ate)) {
    throw new HttpError(400, 'Datas inválidas. Use o formato aaaa-mm-dd.')
  }
  if (de > ate) {
    throw new HttpError(400, 'A data inicial não pode ser maior que a final.')
  }
  const dias = Math.round(
    (new Date(`${ate}T00:00:00Z`).getTime() -
      new Date(`${de}T00:00:00Z`).getTime()) /
      UM_DIA_MS,
  )
  if (dias > 731) {
    throw new HttpError(400, 'O período máximo permitido é de 2 anos.')
  }

  return { de, ate, inicio: inicioDoDia(de), fim: fimDoDia(ate) }
}
