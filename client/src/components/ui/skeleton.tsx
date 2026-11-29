import { cn } from '../../lib/utils'

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-xl bg-gradient-to-r from-secondary via-secondary/60 to-secondary',
        className,
      )}
    />
  )
}
