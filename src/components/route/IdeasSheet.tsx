'use client'

import { RotateCw, Sparkles } from 'lucide-react'
import { BottomSheet } from '@/components/shared/BottomSheet'
import type { Stop } from '@/lib/data'
import { cn } from '@/lib/utils'
import { FoodChips } from './FoodChips'
import { IdeasSkeleton } from './IdeasSkeleton'
import { PlaceIdeas } from './PlaceIdeaRow'
import { TipCallout } from './TipCallout'
import { useStopIdeas, type OnNoteAdded } from './useStopIdeas'

export function SuggestionsBody({
  tripId,
  stop: given,
  onNoteAdded,
}: {
  tripId: string
  stop: Stop
  onNoteAdded?: OnNoteAdded
}) {
  const { stop, data, placeAction, foodAction, adding, loading, retry, refresh, refreshing } = useStopIdeas(
    tripId,
    given,
    onNoteAdded,
  )

  return (
    <div className="flex flex-col gap-5 text-sm" aria-live="polite">
      {data ? (
        <>
          <PlaceIdeas items={data.places} near={stop.name} busy={adding} action={placeAction} />
          <FoodChips items={data.food} busy={adding} action={foodAction} />
          {data.travelTip && <TipCallout tip={data.travelTip} />}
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
              disabled={refreshing}
              onClick={refresh}
            >
              <RotateCw className={cn('size-4', refreshing && 'animate-spin')} aria-hidden />
            </button>
          </div>
        </>
      ) : loading ? (
        <IdeasSkeleton />
      ) : (
        <p className="text-muted-foreground">
          Suggestions unavailable right now.{' '}
          <button type="button" className="font-bold text-accent-text" onClick={retry}>
            Try again
          </button>
        </p>
      )}
    </div>
  )
}

/** The sheet behind the "Ideas" button: the title stays put while the list scrolls; a centred dialog on desktop. */
export function IdeasSheet({ tripId, stop, onClose }: { tripId: string; stop: Stop; onClose: () => void }) {
  return (
    <BottomSheet
      open
      onClose={onClose}
      title={`Ideas for ${stop.name}`}
      className="overflow-hidden lg:max-w-[520px] lg:rounded-xl lg:data-[side=bottom]:top-1/2 lg:data-[side=bottom]:bottom-auto lg:data-[side=bottom]:max-h-[85dvh] lg:data-[side=bottom]:-translate-y-1/2 lg:data-[side=bottom]:border lg:data-[side=bottom]:data-ending-style:-translate-y-[45%] lg:data-[side=bottom]:data-starting-style:-translate-y-[45%]"
      bodyClassName="min-h-0 overflow-y-auto overscroll-contain"
    >
      <SuggestionsBody tripId={tripId} stop={stop} />
    </BottomSheet>
  )
}
