'use client'

import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, ChevronDown, Plus, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Skeleton } from '@/components/ui/skeleton'
import { useStops, useTrip } from '@/hooks/useTrip'
import { useTripMutation } from '@/hooks/useTripMutation'
import { repo, type Stop } from '@/lib/data'
import { geocode } from '@/lib/geo/geocode'
import { appendNote, hasNoteLine, isAddedAfter, stopFromIdea, tryLine } from '@/lib/route/ideas'
import { needsRenormalise } from '@/lib/route/position'
import type { SuggestRequest, SuggestResponse } from '@/lib/suggest/suggestions'
import { cn } from '@/lib/utils'

async function fetchSuggestions(body: SuggestRequest): Promise<SuggestResponse> {
  const res = await fetch('/api/suggest', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error('suggestions failed')
  return res.json()
}

const usable = (data: SuggestResponse | undefined) => (data && !('unavailable' in data) ? data : null)

type Action = {
  label: string
  /** what a screen reader hears, naming the item */
  name: (item: string) => string
  added: (item: string) => boolean
  run: (item: string) => void
}

/** `action` is left out when nothing can be added (closed trip). */
function List({ title, items, action, busy }: { title: string; items: string[]; action?: Action; busy: boolean }) {
  if (!items.length) return null
  return (
    <div>
      <p className="text-xs font-bold text-muted-foreground uppercase">{title}</p>
      <ul className={action ? 'divide-y' : 'list-inside list-disc'}>
        {items.map((item) => {
          if (!action) return <li key={item}>{item}</li>
          const added = action.added(item)
          return (
            <li key={item} className="flex min-h-11 items-center justify-between gap-2 py-0.5">
              <span className="min-w-0 break-words">{item}</span>
              <button
                type="button"
                disabled={added || busy}
                aria-label={added ? `${item} added` : action.name(item)}
                onClick={() => action.run(item)}
                className={cn(
                  'flex h-10 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-bold',
                  added ? 'text-success' : 'border bg-card text-accent-text disabled:opacity-50',
                )}
              >
                {added ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
                {added ? 'Added' : action.label}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Saved ideas show at once; the AI is asked only for a stop that has none, or on "Refresh ideas". */
export function SuggestionsBody({
  tripId,
  stop: given,
  onNoteAdded,
}: {
  tripId: string
  stop: Stop
  /** lets an open stop editor keep up with the saved notes */
  onNoteAdded?: (saved: Stop, line: string) => void
}) {
  const client = useQueryClient()
  const { trip } = useTrip(tripId)
  const stops = useStops(tripId).data ?? []
  const mutation = useTripMutation(tripId)
  const index = stops.findIndex((s) => s.id === given.id)
  const stop = stops[index] ?? given
  const canAdd = index >= 0 && trip?.status === 'open'
  const arriveAt = stop.arriveAt ?? undefined
  const queryKey = ['suggest', stop.id, stop.name, arriveAt]

  async function generate(fresh: boolean) {
    const result = await fetchSuggestions({ stopName: stop.name, arriveAt, fresh })
    const ideas = usable(result)
    if (ideas) {
      // a failed save still shows them; they are asked for again next time
      await repo.saveStopSuggestions(stop.id, ideas).catch(() => {})
      void client.invalidateQueries({ queryKey: ['stops', tripId] })
    }
    return result
  }

  const query = useQuery({
    queryKey,
    queryFn: () => generate(false),
    enabled: !stop.suggestions,
    staleTime: Infinity,
    retry: false,
  })
  const refresh = useMutation({
    mutationFn: () => generate(true),
    onSuccess: (result) => {
      if (!usable(result)) toast.error('Couldn’t get new ideas right now.')
    },
    onError: () => toast.error('Couldn’t get new ideas right now.'),
  })
  const data = usable(refresh.data) ?? stop.suggestions ?? usable(query.data)

  const undo = (id: string) => mutation.mutate((r) => r.deleteStop(id))

  function addToRoute(place: string) {
    const input = stopFromIdea(stops, index, place)
    mutation.mutate(async (r) => {
      // a failed lookup adds the stop without a place on the map
      const found = await geocode(`${place}, ${stop.name}`)
      const created = await r.upsertStop(tripId, { ...input, lat: found?.lat ?? null, lng: found?.lng ?? null })
      if (stops.some((s) => needsRenormalise(s.position, input.position))) await r.renormaliseStops(tripId)
      toast.success(`Added ${place} after ${stop.name}`, {
        duration: 8000,
        action: { label: 'Undo', onClick: () => undo(created.id) },
      })
    })
  }

  function addToNotes(dish: string) {
    const line = tryLine(dish)
    mutation.mutate(async (r) => {
      const saved = await r.upsertStop(tripId, { ...stop, notes: appendNote(stop.notes, line) })
      onNoteAdded?.(saved, line)
    })
  }

  return (
    <div className="flex flex-col gap-3 text-sm" aria-live="polite">
      {data ? (
        <>
          <List
            title="See"
            items={data.places}
            busy={mutation.isPending}
            action={
              canAdd
                ? {
                    label: 'Add to route',
                    name: (place) => `Add ${place} to route`,
                    added: (place) => isAddedAfter(stops, index, place),
                    run: addToRoute,
                  }
                : undefined
            }
          />
          <List
            title="Eat"
            items={data.food}
            busy={mutation.isPending}
            action={
              canAdd
                ? {
                    label: 'Add to notes',
                    name: (dish) => `Add ${dish} to notes`,
                    added: (dish) => hasNoteLine(stop.notes, tryLine(dish)),
                    run: addToNotes,
                  }
                : undefined
            }
          />
          {data.travelTip && (
            <div>
              <p className="text-xs font-bold text-muted-foreground uppercase">Tip</p>
              <p className="rounded-md bg-accent-soft p-2 text-accent-soft-fg">{data.travelTip}</p>
            </div>
          )}
          <p className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted-foreground">
            <span>AI suggestions — check before you go</span>
            <button
              type="button"
              className="py-2 font-bold text-accent-text disabled:opacity-50"
              disabled={refresh.isPending}
              onClick={() => refresh.mutate()}
            >
              {refresh.isPending ? 'Refreshing…' : 'Refresh ideas'}
            </button>
          </p>
        </>
      ) : query.isFetching ? (
        <div className="flex flex-col gap-2" aria-busy aria-label="Loading suggestions">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : (
        <p className="text-muted-foreground">
          Suggestions unavailable right now.{' '}
          <button type="button" className="font-bold text-accent-text" onClick={() => query.refetch()}>
            Try again
          </button>
        </p>
      )}
    </div>
  )
}

/** The collapsed card inside the stop editor. */
export function StopSuggestions({
  tripId,
  stop,
  onNoteAdded,
}: {
  tripId: string
  stop: Stop
  onNoteAdded?: (saved: Stop, line: string) => void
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
        <Sparkles className="size-4 text-accent-text" />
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
