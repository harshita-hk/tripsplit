'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRange } from '@/components/shared/dates'
import { card } from '@/components/shared/ui'
import { useMyTrips } from '@/hooks/useTrip'
import type { MyTripSummary } from '@/lib/data'
import { formatMoney } from '@/lib/money/format'
import { cn } from '@/lib/utils'

export function BalanceLabel({
  trip,
  compact = false,
}: {
  trip: Pick<MyTripSummary, 'myBalanceMinor' | 'currency'>
  compact?: boolean
}) {
  const { myBalanceMinor: b, currency } = trip
  if (b === 0) return <span className="text-sm font-bold whitespace-nowrap text-muted-foreground">Settled</span>
  const owed = b > 0
  return (
    <span
      className={cn(
        'inline-block max-w-full rounded-full px-2.5 py-1 text-sm font-bold',
        owed ? 'bg-success-soft text-success-fg' : 'bg-danger-soft text-danger',
      )}
    >
      {owed
        ? `${compact ? 'Owed' : 'You’re owed'} ${formatMoney(b, currency)}`
        : `${compact ? 'Owe' : 'You owe'} ${formatMoney(-b, currency)}`}
    </span>
  )
}

export function TripRow({ trip, onNavigate }: { trip: MyTripSummary; onNavigate?: () => void }) {
  return (
    <Link
      href={`/t/${trip.id}`}
      onClick={onNavigate}
      className={cn(card, 'flex w-full min-w-0 items-center gap-3 p-4 transition-colors hover:bg-muted')}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-base font-extrabold">{trip.name}</p>
          {trip.isDemo && <Badge variant="outline">Demo</Badge>}
          <Badge variant={trip.status === 'open' ? 'secondary' : 'outline'}>
            {trip.status === 'open' ? 'Open' : 'Closed'}
          </Badge>
        </div>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {formatRange(trip.startDate, trip.endDate)} · {trip.memberCount} traveller{trip.memberCount === 1 ? '' : 's'}
        </p>
        <div className="mt-2">
          <BalanceLabel trip={trip} />
        </div>
      </div>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  )
}

/** "Your trips" on the start page. Renders nothing when the user has no trips. */
export function MyTrips() {
  const { data, isPending, isError } = useMyTrips()
  // avoid flashing a skeleton for first-time visitors, whose (empty) answer arrives instantly
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 250)
    return () => clearTimeout(t)
  }, [])

  if (isPending) {
    return slow ? (
      <section aria-label="Your trips" aria-busy className="flex flex-col gap-3">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </section>
    ) : null
  }
  if (isError || !data || data.length === 0) return null

  return (
    <section aria-labelledby="my-trips-heading" className="flex min-w-0 flex-col gap-3">
      <h2 id="my-trips-heading" className="text-lg font-extrabold">
        Your trips
      </h2>
      <ul className="grid min-w-0 gap-3 lg:grid-cols-2">
        {data.map((trip) => (
          <li key={trip.id} className="min-w-0">
            <TripRow trip={trip} />
          </li>
        ))}
      </ul>
    </section>
  )
}
