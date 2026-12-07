'use client'

import { useId, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, Sparkles } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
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

export function StopSuggestions({ stopName, arriveAt, days }: { stopName: string; arriveAt?: string; days?: number }) {
  const [open, setOpen] = useState(false)
  const panel = useId()
  // asked only when opened, then kept for the session
  const query = useQuery({
    queryKey: ['suggest', stopName, arriveAt, days],
    queryFn: () => fetchSuggestions({ stopName, arriveAt, days }),
    enabled: open,
    staleTime: Infinity,
    retry: false,
  })
  const data = query.data && !('unavailable' in query.data) ? query.data : null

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
        <span className="min-w-0 flex-1 truncate text-left">Ideas for {stopName}</span>
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div id={panel} className="flex flex-col gap-3 px-3 pb-3" aria-live="polite">
          {query.isFetching && !data ? (
            <div className="flex flex-col gap-2" aria-busy aria-label="Loading suggestions">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : data ? (
            <>
              <List title="See" items={data.places} />
              <List title="Eat" items={data.food} />
              {data.travelTip && <p className="rounded-md bg-accent-soft p-2 text-accent-soft-fg">{data.travelTip}</p>}
              <p className="text-xs text-muted-foreground">AI suggestions — check before you go.</p>
            </>
          ) : (
            <p className="text-muted-foreground">
              Suggestions unavailable right now.{' '}
              <button type="button" className="font-bold text-accent-text" onClick={() => query.refetch()}>
                Try again
              </button>
            </p>
          )}
        </div>
      )}
    </section>
  )
}
