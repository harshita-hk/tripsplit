import type { LucideIcon } from 'lucide-react'
import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

export function EmptyState({
  Icon,
  title,
  text,
  children,
}: {
  Icon: LucideIcon
  title: string
  text: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed bg-card px-6 py-10 text-center">
      <span className="mb-1 flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-soft-fg">
        <Icon className="size-6" />
      </span>
      <p className="font-bold">{title}</p>
      <p className="text-sm text-muted-foreground">{text}</p>
      {children && <div className="mt-2">{children}</div>}
    </div>
  )
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState Icon={TriangleAlert} title="Could not load this" text="Check your connection and try again.">
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </EmptyState>
  )
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-2xl" />
      ))}
    </div>
  )
}
