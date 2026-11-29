import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

type Variante = 'info' | 'success' | 'warning' | 'destructive'

const estilos: Record<Variante, string> = {
  info: 'border-sky-500/25 bg-sky-500/10 text-sky-100',
  success: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-100',
  warning: 'border-amber-500/25 bg-amber-500/10 text-amber-100',
  destructive: 'border-red-500/25 bg-red-500/10 text-red-100',
}

const Icones: Record<Variante, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: TriangleAlert,
  destructive: AlertCircle,
}

export function Alert({
  variante = 'info',
  titulo,
  children,
  className,
}: {
  variante?: Variante
  titulo?: string
  children?: ReactNode
  className?: string
}) {
  const Icone = Icones[variante]
  return (
    <div
      className={cn(
        'flex gap-3 rounded-xl border p-3.5 text-sm',
        estilos[variante],
        className,
      )}
      role="alert"
    >
      <Icone className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="space-y-0.5">
        {titulo && <p className="font-medium">{titulo}</p>}
        {children && <div className="text-[13px] opacity-90">{children}</div>}
      </div>
    </div>
  )
}
