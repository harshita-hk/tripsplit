'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { SearchX } from 'lucide-react'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/shared/states'
import { TripNav } from '@/components/trip/TripNav'
import { useRealtimeTrip } from '@/hooks/useRealtimeTrip'
import { useTrip } from '@/hooks/useTrip'

export default function TripLayout({ children }: { children: React.ReactNode }) {
  const tripId = String(useParams<{ tripId: string }>().tripId)
  const { trip, me, isLoading, error, refetch } = useTrip(tripId)
  useRealtimeTrip(tripId)

  if (isLoading || error || !trip || !me) {
    return (
      <main id="main" tabIndex={-1} className="outline-none mx-auto w-full max-w-md px-5 py-8">
        {isLoading ? (
          <ListSkeleton rows={5} />
        ) : error ? (
          <ErrorState onRetry={refetch} />
        ) : (
          <EmptyState
            Icon={SearchX}
            title="Trip not found"
            text="Open the invite link you were sent to join this trip."
          >
            <Link href="/" className="font-semibold text-accent-text">
              Go to the start page
            </Link>
          </EmptyState>
        )}
      </main>
    )
  }

  return (
    <div className="flex min-h-dvh">
      <TripNav tripId={tripId} tripName={trip.name} me={me} />
      <main id="main" tabIndex={-1} className="outline-none mx-auto flex w-full max-w-md min-w-0 flex-col gap-5 px-5 pt-6 pb-28 lg:max-w-5xl lg:px-8 lg:pb-10">
        {children}
      </main>
    </div>
  )
}
