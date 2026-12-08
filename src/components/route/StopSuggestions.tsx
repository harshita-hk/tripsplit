'use client'

import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Skeleton } from '@/components/ui/skeleton'
import { repo, type Stop } from '@/lib/data'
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

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div>
      <p className="text-xs font-bold text-muted-foreground uppercase">{title}</p>
      <ul className="list-inside list-disc">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

/** Saved ideas show at once; the AI is asked only for a stop that has none, or on "Refresh ideas". */
export function SuggestionsBody({ tripId, stop }: { tripId: string; stop: Stop }) {
  const client = useQueryClient()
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

  return (
    <div className="flex flex-col gap-3 text-sm" aria-live="polite">
      {data ? (
        <>
          <List title="See" items={data.places} />
          <List title="Eat" items={data.food} />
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
export function StopSuggestions({ tripId, stop }: { tripId: string; stop: Stop }) {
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
          <SuggestionsBody tripId={tripId} stop={stop} />
        </div>
      )}
    </section>
  )
}
