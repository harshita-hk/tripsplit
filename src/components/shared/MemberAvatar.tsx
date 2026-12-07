import { cn } from '@/lib/utils'

const COLORS = ['bg-avatar-1', 'bg-avatar-2', 'bg-avatar-3', 'bg-avatar-4']

export function MemberAvatar({
  name,
  color,
  className,
}: {
  name: string
  color: number
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-avatar-fg',
        COLORS[(color - 1) % COLORS.length],
        className,
      )}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  )
}
