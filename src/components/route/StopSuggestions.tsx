'use client'

import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  ChevronDown,
  Map as MapIcon,
  Lightbulb,
  MapPin,
  Plus,
  RotateCw,
  Sparkles,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Skeleton } from '@/components/ui/skeleton'
import { useStops, useTrip } from '@/hooks/useTrip'
import { useTripMutation } from '@/hooks/useTripMutation'
import { repo, type Stop } from '@/lib/data'
import { geocode } from '@/lib/geo/geocode'
import { searchUrl } from '@/lib/maps/googleMapsUrls'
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
  /** what a screen reader hears, naming the item */
  name: (item: string) => string
  added: (item: string) => boolean
  run: (item: string) => void
}

function Section({ Icon, title, children }: { Icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-base font-semibold">
        <Icon className="size-4.5 text-accent-text" aria-hidden />
        {title}
      </h3>
      {children}
    </section>
  )
}

/** One card per place. `action` is left out when nothing can be added (closed trip). */
function Places({ items, near, action, busy }: { items: string[]; near: string; action?: Action; busy: boolean }) {
  if (!items.length) return null
  return (
    <Section Icon={MapPin} title={`Places to visit (${items.length})`}>
      <ul className="flex flex-col gap-2">
        {items.map((place) => {
          const added = action?.added(place)
          return (
            <li key={place} className="flex min-h-14 items-center gap-2 rounded-lg border bg-muted/50 py-1.5 pr-1 pl-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-soft-fg">
                <MapPin className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 font-medium break-words">{place}</span>
              {action && (
                <button
                  type="button"
                  disabled={added || busy}
                  aria-label={added ? `${place} added` : action.name(place)}
                  onClick={() => action.run(place)}
                  className={cn(
                    'flex h-10 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-bold',
                    added ? 'text-success' : 'border bg-card text-accent-text disabled:opacity-50',
                  )}
                >
                  {added ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
                  {added ? 'Added' : 'Add to route'}
                </button>
              )}
              <a
                href={searchUrl({ name: `${place}, ${near}` })}
                target="_blank"
                rel="noopener"
                aria-label={`Find ${place} on Google Maps`}
                className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <MapIcon className="size-4" aria-hidden />
              </a>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

const chip = 'flex min-h-10 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 py-1.5 text-left font-medium text-accent-soft-fg'

/** Dishes as chips; tapping one saves it to the stop's notes. */
function Food({ items, action, busy }: { items: string[]; action?: Action; busy: boolean }) {
  if (!items.length) return null
  return (
    <Section Icon={UtensilsCrossed} title={`Local food (${items.length})`}>
      <ul className="flex flex-wrap gap-2">
        {items.map((dish) => {
          if (!action)
            return (
              <li key={dish} className={chip}>
                {dish}
              </li>
            )
          const added = action.added(dish)
          return (
            <li key={dish}>
              <button
                type="button"
                disabled={added || busy}
                aria-label={added ? `${dish} added` : action.name(dish)}
                onClick={() => action.run(dish)}
                className={cn(chip, added ? 'border border-current' : 'disabled:opacity-60')}
              >
                {dish}
                {added ? (
                  <Check className="size-4 shrink-0" aria-hidden />
                ) : (
                  <Plus className="size-4 shrink-0" aria-hidden />
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

/** The same shape as the loaded content, so nothing jumps. */
function Loading() {
  return (
    <div className="flex flex-col gap-5" aria-busy aria-label="Loading suggestions">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-14 w-full rounded-lg" />
        <Skeleton className="h-14 w-full rounded-lg" />
        <Skeleton className="h-14 w-full rounded-lg" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-32" />
        <div className="flex gap-2">
          <Skeleton className="h-10 w-24 rounded-full" />
          <Skeleton className="h-10 w-32 rounded-full" />
          <Skeleton className="h-10 w-20 rounded-full" />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-16 w-full rounded-lg" />
      </div>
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
    <div className="flex flex-col gap-5 text-sm" aria-live="polite">
      {data ? (
        <>
          <Places
            items={data.places}
            near={stop.name}
            busy={mutation.isPending}
            action={
              canAdd
                ? {
                    name: (place) => `Add ${place} to route`,
                    added: (place) => isAddedAfter(stops, index, place),
                    run: addToRoute,
                  }
                : undefined
            }
          />
          <Food
            items={data.food}
            busy={mutation.isPending}
            action={
              canAdd
                ? {
                    name: (dish) => `Add ${dish} to notes`,
                    added: (dish) => hasNoteLine(stop.notes, tryLine(dish)),
                    run: addToNotes,
                  }
                : undefined
            }
          />
          {data.travelTip && (
            <Section Icon={Lightbulb} title="Travel tip">
              <p className="rounded-r-lg border-l-4 border-accent bg-muted p-3 text-foreground">{data.travelTip}</p>
            </Section>
          )}
          <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5">
              <Sparkles className="size-3.5 shrink-0" aria-hidden />
              AI suggestions · check before you go
            </p>
            <button
              type="button"
              aria-label="Refresh ideas"
              title="Refresh ideas"
              className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-card text-accent-text disabled:opacity-50"
              disabled={refresh.isPending}
              onClick={() => refresh.mutate()}
            >
              <RotateCw className={cn('size-4', refresh.isPending && 'animate-spin')} aria-hidden />
            </button>
          </div>
        </>
      ) : query.isFetching ? (
        <Loading />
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
