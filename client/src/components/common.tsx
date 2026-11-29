import type { ComponentType, ReactNode } from 'react'
import { CalendarDays, Inbox, type LucideIcon } from 'lucide-react'
import { Card } from './ui/card'
import { Skeleton } from './ui/skeleton'
import { cn, formatarData, hojeISO } from '../lib/utils'
import type { StatusFiado } from '../lib/types'
import { Badge } from './ui/badge'

/* ------------------------------- Page header ------------------------------ */
export function PageHeader({
  titulo,
  descricao,
  acoes,
  icone: Icone,
}: {
  titulo: string
  descricao?: string
  acoes?: ReactNode
  icone?: LucideIcon
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="flex items-center gap-2.5">
          {Icone && (
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
              <Icone className="h-[18px] w-[18px]" />
            </span>
          )}
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-wide sm:text-4xl">
            {titulo}
          </h1>
        </div>
        {descricao && (
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            {descricao}
          </p>
        )}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  )
}

/* --------------------------------- Stat card ------------------------------- */
export function StatCard({
  rotulo,
  valor,
  detalhe,
  icone: Icone,
  tom = 'gold',
  carregando,
}: {
  rotulo: string
  valor: ReactNode
  detalhe?: ReactNode
  icone: ComponentType<{ className?: string }>
  tom?: 'gold' | 'purple' | 'green' | 'red' | 'blue'
  carregando?: boolean
}) {
  const tons = {
    gold: 'border-primary/20 bg-primary/10 text-primary',
    purple: 'border-violet-500/20 bg-violet-500/10 text-violet-300',
    green: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
    red: 'border-red-500/20 bg-red-500/10 text-red-300',
    blue: 'border-sky-500/20 bg-sky-500/10 text-sky-300',
  }

  return (
    <Card className="relative overflow-hidden p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.09em] text-muted-foreground">
            {rotulo}
          </p>
          {carregando ? (
            <Skeleton className="mt-3 h-7 w-28" />
          ) : (
            <div className="mt-2 truncate font-display text-[26px] font-semibold leading-none tracking-wide text-foreground sm:text-[28px]">
              {valor}
            </div>
          )}
          {detalhe && !carregando && (
            <div className="mt-2 text-xs text-muted-foreground">{detalhe}</div>
          )}
        </div>
        <span
          className={cn(
            'grid h-10 w-10 shrink-0 place-items-center rounded-xl border',
            tons[tom],
          )}
        >
          <Icone className="h-5 w-5" />
        </span>
      </div>
    </Card>
  )
}

/* -------------------------------- Empty state ------------------------------ */
export function EmptyState({
  titulo,
  descricao,
  acao,
  icone: Icone = Inbox,
}: {
  titulo: string
  descricao?: string
  acao?: ReactNode
  icone?: LucideIcon
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl border border-border bg-secondary/50 text-muted-foreground">
        <Icone className="h-6 w-6" />
      </span>
      <div>
        <p className="font-display text-xl tracking-wide">{titulo}</p>
        {descricao && (
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            {descricao}
          </p>
        )}
      </div>
      {acao}
    </div>
  )
}

/* ------------------------------- Status badge ------------------------------ */
export function StatusFiadoBadge({ status }: { status: StatusFiado }) {
  const mapa = {
    pendente: { texto: 'Pendente', variant: 'warning' as const },
    atrasado: { texto: 'Atrasado', variant: 'destructive' as const },
    pago: { texto: 'Pago', variant: 'success' as const },
  }
  return <Badge variant={mapa[status].variant}>{mapa[status].texto}</Badge>
}

/* ------------------------------- Period filter ----------------------------- */
export function PeriodoFiltro({
  de,
  ate,
  onChange,
  compacto,
}: {
  de: string
  ate: string
  onChange: (de: string, ate: string) => void
  compacto?: boolean
}) {
  const hoje = hojeISO()

  const presets = [
    { rotulo: 'Hoje', de: hoje, ate: hoje },
    { rotulo: '7 dias', de: somarDias(hoje, -6), ate: hoje },
    {
      rotulo: 'Este mês',
      de: `${hoje.slice(0, 8)}01`,
      ate: hoje,
    },
    {
      rotulo: 'Mês passado',
      de: mesPassado(hoje).de,
      ate: mesPassado(hoje).ate,
    },
  ]

  return (
    <div className={cn('flex flex-col gap-2', compacto && 'gap-1.5')}>
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => {
          const ativo = p.de === de && p.ate === ate
          return (
            <button
              key={p.rotulo}
              type="button"
              onClick={() => onChange(p.de, p.ate)}
              className={cn(
                'rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors',
                ativo
                  ? 'border-primary/40 bg-primary/15 text-primary'
                  : 'border-border bg-card/40 text-muted-foreground hover:text-foreground',
              )}
            >
              {p.rotulo}
            </button>
          )
        })}
      </div>
      <div className="flex items-center gap-2">
        <div className="relative flex-1 sm:w-40 sm:flex-none">
          <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="date"
            value={de}
            max={ate}
            onChange={(e) => onChange(e.target.value, ate)}
            className="h-9 w-full rounded-lg border border-input bg-background/60 pl-8 pr-2 text-xs text-foreground focus:border-primary/50 focus:outline-none"
            aria-label="Data inicial"
          />
        </div>
        <span className="text-xs text-muted-foreground">até</span>
        <div className="relative flex-1 sm:w-40 sm:flex-none">
          <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="date"
            value={ate}
            min={de}
            max={hoje}
            onChange={(e) => onChange(de, e.target.value)}
            className="h-9 w-full rounded-lg border border-input bg-background/60 pl-8 pr-2 text-xs text-foreground focus:border-primary/50 focus:outline-none"
            aria-label="Data final"
          />
        </div>
      </div>
    </div>
  )
}

export function ResumoPeriodo({ de, ate }: { de: string; ate: string }) {
  return (
    <p className="text-xs text-muted-foreground">
      Período: {formatarData(de)} a {formatarData(ate)}
    </p>
  )
}

function isoLocal(data: Date): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(
    data.getDate(),
  ).padStart(2, '0')}`
}

function somarDias(dataISO: string, dias: number): string {
  const data = new Date(`${dataISO}T12:00:00`)
  data.setDate(data.getDate() + dias)
  return isoLocal(data)
}

function mesPassado(dataISO: string): { de: string; ate: string } {
  const data = new Date(`${dataISO}T12:00:00`)
  const primeiro = new Date(data.getFullYear(), data.getMonth() - 1, 1)
  const ultimo = new Date(data.getFullYear(), data.getMonth(), 0)
  return { de: isoLocal(primeiro), ate: isoLocal(ultimo) }
}
