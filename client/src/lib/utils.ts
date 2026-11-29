import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { FormaPagamento, StatusFiado } from './types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

export function formatBRL(valor: number | null | undefined): string {
  return brl.format(Number.isFinite(Number(valor)) ? Number(valor) : 0)
}

/** Formata "2026-11-22" ou ISO completo. Datas puras não sofrem fuso. */
export function formatarData(valor: string | Date | null | undefined): string {
  if (!valor) return '—'
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [ano, mes, dia] = valor.split('-')
    return `${dia}/${mes}/${ano}`
  }
  return new Date(valor).toLocaleDateString('pt-BR')
}

export function formatarDataHora(
  valor: string | Date | null | undefined,
): string {
  if (!valor) return '—'
  return new Date(valor).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Data local (não UTC) no formato YYYY-MM-DD. */
export function hojeISO(): string {
  const d = new Date()
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mes}-${dia}`
}

export function primeiroDiaMesISO(): string {
  return `${hojeISO().slice(0, 8)}01`
}

export function adicionarDiasISO(dataISO: string, dias: number): string {
  const d = new Date(`${dataISO}T12:00:00`)
  d.setDate(d.getDate() + dias)
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mes}-${dia}`
}

export function formatarPercentual(valor: number): string {
  return `${Number(valor.toFixed(2)).toLocaleString('pt-BR')}%`
}

export const rotuloForma: Record<FormaPagamento, string> = {
  dinheiro: 'Dinheiro',
  pix: 'PIX',
  cartao: 'Cartão',
  fiado: 'Fiado',
}

export const rotuloStatus: Record<StatusFiado, string> = {
  pendente: 'Pendente',
  atrasado: 'Atrasado',
  pago: 'Pago',
}

export function iniciais(nome: string): string {
  return nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('')
}

export function lerNumero(valor: string): number {
  const normalizado = valor.replace(/\./g, '').replace(',', '.')
  const numero = Number(normalizado)
  return Number.isFinite(numero) ? numero : 0
}

export function hojeExtenso(): string {
  return new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}
