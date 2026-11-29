import type { Response } from 'express'
import { formatarDataBR } from './datas'

/**
 * Gera CSV compatível com Excel em português:
 * - BOM UTF-8 para acentos
 * - separador ";" (padrão pt-BR)
 * - valores decimais com vírgula
 * - datas dd/mm/aaaa
 */
export function enviarCsv(
  res: Response,
  nomeArquivo: string,
  cabecalho: string[],
  linhas: Array<Array<string | number | null | undefined>>,
): void {
  const escapar = (valor: string | number | null | undefined): string => {
    if (valor === null || valor === undefined) return ''
    const texto = String(valor).replace(/"/g, '""')
    return /[";\r\n]/.test(texto) ? `"${texto}"` : texto
  }

  const conteudo =
    '\uFEFF' +
    [cabecalho, ...linhas]
      .map((linha) => linha.map(escapar).join(';'))
      .join('\r\n')

  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${nomeArquivo}"`,
  )
  res.send(conteudo)
}

/** Número monetário com vírgula decimal (ex.: 1234.5 -> "1234,50"). */
export function moedaCsv(valor: number): string {
  return valor.toFixed(2).replace('.', ',')
}

/** Data brasileira; aceita Date ou string ISO. */
export function dataCsv(data: Date | string | null | undefined): string {
  if (!data) return ''
  return formatarDataBR(data)
}
