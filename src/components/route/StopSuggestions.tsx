'use client'

import { useId, useState } from 'react'
import { ChevronDown, Sparkles } from 'lucide-react'
import type { Stop } from '@/lib/data'
import { cn } from '@/lib/utils'
import { SuggestionsBody } from './IdeasSheet'
import type { OnNoteAdded } from './useStopIdeas'

/** The collapsed card inside the stop editor. */
export function StopSuggestions({
  tripId,
  stop,
  onNoteAdded,
}: {
  tripId: string
  stop: Stop
  onNoteAdded?: OnNoteAdded
}) {
  const [open, setOpen] = useState(false)
  const panel = useId()

  return (
    <section className="rounded-lg border bg-card text-sm">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
        className="flex h-11 w-full items-center gap-2 px-3 font-bold"
      >
        <Sparkles className="size-4 text-accent-text" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-left">Ideas for {stop.name}</span>
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div id={panel} className="px-3 pb-3">
          <SuggestionsBody tripId={tripId} stop={stop} onNoteAdded={onNoteAdded} />
        </div>
      )}
    </section>
  )
}
