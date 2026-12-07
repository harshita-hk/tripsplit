import { Plus } from 'lucide-react'
import { MODE_META } from '@/components/shared/meta'
import type { TravelMode } from '@/lib/data'

export function LegConnector({
  mode,
  from,
  to,
  readOnly,
  onPickMode,
  onInsert,
}: {
  mode: TravelMode | null
  from: string
  to: string
  readOnly: boolean
  onPickMode: () => void
  onInsert: () => void
}) {
  const { label, Icon } = MODE_META[mode ?? 'car']
  return (
    <div className="ml-6 flex items-center justify-between gap-2 border-l-2 py-2 pl-5">
      <button
        type="button"
        disabled={readOnly}
        onClick={onPickMode}
        aria-label={`Travel from ${from} to ${to}: ${label}. Change mode`}
        className="flex h-9 items-center gap-1.5 rounded-full bg-accent-soft px-3 text-sm font-bold text-accent-soft-fg"
      >
        <Icon className="size-4" />
        {label}
      </button>
      {!readOnly && (
        <button
          type="button"
          onClick={onInsert}
          aria-label={`Insert a stop between ${from} and ${to}`}
          className="flex h-9 items-center gap-1 rounded-full border bg-card px-3 text-xs font-bold text-accent-text"
        >
          <Plus className="size-3.5" /> insert stop
        </button>
      )}
    </div>
  )
}
