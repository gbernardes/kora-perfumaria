import { cn } from '../../lib/utils'

export function Progress({
  value,
  className,
  indicatorClassName,
}: {
  value: number
  className?: string
  indicatorClassName?: string
}) {
  const seguro = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))
  return (
    <div
      className={cn(
        'h-1.5 w-full overflow-hidden rounded-full bg-secondary',
        className,
      )}
      role="progressbar"
      aria-valuenow={Math.round(seguro)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn(
          'h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500',
          indicatorClassName,
        )}
        style={{ width: `${seguro}%` }}
      />
    </div>
  )
}
