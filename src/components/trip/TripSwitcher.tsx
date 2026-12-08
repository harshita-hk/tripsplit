'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, ChevronDown, Plus } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { BottomSheet } from '@/components/shared/BottomSheet'
import { BalanceLabel } from '@/components/trip/MyTrips'
import { useMyTrips } from '@/hooks/useTrip'
import { formatRange } from '@/components/shared/dates'
import type { MyTripSummary } from '@/lib/data'
import { cn } from '@/lib/utils'

function TripChoice({ trip, current }: { trip: MyTripSummary; current: boolean }) {
  return (
    <>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate font-bold">
          <span className="truncate">{trip.name}</span>
          {current && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {formatRange(trip.startDate, trip.endDate)}
          {trip.status === 'closed' ? ' · Closed' : ''}
        </p>
      </div>
      <BalanceLabel trip={trip} compact />
    </>
  )
}

const rowClass = 'flex min-h-14 items-center gap-3 rounded-md px-3 py-2 hover:bg-muted'

/**
 * Tap the trip name to jump to another trip or start a new one: a bottom sheet on phones,
 * a popover from `lg` up. `children` is the visible trigger content.
 */
export function TripSwitcher({
  tripId,
  children,
  triggerClassName,
  popoverSide = 'bottom',
  sheet = true,
}: {
  tripId: string
  children: React.ReactNode
  triggerClassName?: string
  popoverSide?: 'bottom' | 'top'
  /** false when the trigger only exists on desktop */
  sheet?: boolean
}) {
  const [open, setOpen] = useState(false)
  const { data: trips, isPending, isError } = useMyTrips()
  const label = 'Switch trip'
  // no aria-label: the accessible name stays the visible trip name, so headings keep their text

  const list = (
    <>
      {isPending && <p className="px-3 py-2 text-sm text-muted-foreground">Loading your trips…</p>}
      {isError && <p className="px-3 py-2 text-sm text-danger">Could not load your trips.</p>}
    </>
  )

  return (
    <>
      {sheet && (
        <button
          type="button"
          title={label}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className={cn('flex lg:hidden', triggerClassName)}
        >
          {children}
        </button>
      )}
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Your trips">
        <nav aria-label="Your trips" className="flex flex-col gap-1">
          {list}
          {trips?.map((t) => (
            <Link
              key={t.id}
              href={`/t/${t.id}`}
              aria-current={t.id === tripId ? 'true' : undefined}
              onClick={() => setOpen(false)}
              className={cn(rowClass, t.id === tripId && 'bg-muted')}
            >
              <TripChoice trip={t} current={t.id === tripId} />
            </Link>
          ))}
          <Link
            href="/"
            onClick={() => setOpen(false)}
            className={cn(rowClass, 'font-bold text-accent-text')}
          >
            <Plus className="size-5" /> New trip
          </Link>
        </nav>
      </BottomSheet>

      <DropdownMenu>
        <DropdownMenuTrigger
          title={label}
          render={<button type="button" className={cn(sheet ? 'hidden lg:flex' : 'flex', triggerClassName)} />}
        >
          {children}
        </DropdownMenuTrigger>
        <DropdownMenuContent side={popoverSide} className="w-80 max-w-[90vw]">
          {list}
          {trips?.map((t) => (
            <DropdownMenuItem
              key={t.id}
              render={<Link href={`/t/${t.id}`} aria-current={t.id === tripId ? 'true' : undefined} />}
              className={cn(rowClass, 'cursor-pointer', t.id === tripId && 'bg-muted')}
            >
              <TripChoice trip={t} current={t.id === tripId} />
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem
            render={<Link href="/" />}
            className={cn(rowClass, 'cursor-pointer font-bold text-accent-text')}
          >
            <Plus className="size-5" /> New trip
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}

export function TripNameTrigger({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1">
      <span className="truncate">{name}</span>
      <ChevronDown className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </span>
  )
}
