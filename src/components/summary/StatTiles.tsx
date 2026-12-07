import { cn } from '@/lib/utils'

export function StatTiles({ tiles }: { tiles: { label: string; value: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {tiles.map((tile, i) => (
        <div
          key={tile.label}
          className={cn('rounded-2xl border p-3', i === 0 ? 'border-primary bg-primary text-primary-foreground' : 'bg-card')}
        >
          <dt className={cn('text-xs font-semibold', i === 0 ? 'opacity-80' : 'text-muted-foreground')}>
            {tile.label}
          </dt>
          <dd className="truncate text-xl font-extrabold">{tile.value}</dd>
        </div>
      ))}
    </dl>
  )
}
