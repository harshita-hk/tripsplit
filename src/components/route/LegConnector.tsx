import { ExternalLink, Plus } from 'lucide-react'
import { MODE_META } from '@/components/shared/meta'
import type { TravelMode } from '@/lib/data'

export function LegConnector({
  mode,
  from,
  to,
  mapsUrl,
  readOnly,
  onPickMode,
  onInsert,
}: {
  mode: TravelMode | null
  from: string
  to: string
  /** this leg in Google Maps */
  mapsUrl: string
  readOnly: boolean
  onPickMode: () => void
  onInsert: () => void
}) {
  const { label, Icon } = MODE_META[mode ?? 'car']
  return (
    <div className="ml-6 flex flex-wrap items-center gap-x-0.5 gap-y-2 border-l-2 py-2 pl-2">
      <button
        type="button"
        disabled={readOnly}
        onClick={onPickMode}
        aria-label={`Travel from ${from} to ${to}: ${label}. Change mode`}
        className="flex h-9 items-center gap-1.5 rounded-full bg-accent-soft px-2.5 text-sm font-bold text-accent-soft-fg"
      >
        <Icon className="size-4" />
        {label}
      </button>
      <a
        href={mapsUrl}
        target="_blank"
        rel="noopener"
        aria-label={mode === 'flight' ? `View ${to} on Google Maps` : `Directions from ${from} to ${to} in Google Maps`}
        className="flex h-9 items-center gap-1 px-1 text-xs font-bold text-accent-text"
      >
        Directions <ExternalLink className="size-3.5" aria-hidden />
      </a>
      {!readOnly && (
        <button
          type="button"
          onClick={onInsert}
          aria-label={`Insert a stop between ${from} and ${to}`}
          className="ml-auto flex h-9 items-center gap-1 rounded-full border bg-card px-2.5 text-xs font-bold text-accent-text"
        >
          <Plus className="size-3.5" /> insert stop
        </button>
      )}
    </div>
  )
}
