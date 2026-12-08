'use client'

import { Fragment, useState } from 'react'
import { useParams } from 'next/navigation'
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useQueryClient } from '@tanstack/react-query'
import { ExternalLink, MapPin, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LegConnector } from '@/components/route/LegConnector'
import { ModePicker } from '@/components/route/ModePicker'
import { RouteMapSection } from '@/components/route/RouteMapSection'
import { StopCard } from '@/components/route/StopCard'
import { StopSheet, type StopDraft } from '@/components/route/StopSheet'
import { SuggestionsBody } from '@/components/route/StopSuggestions'
import { BottomSheet } from '@/components/shared/BottomSheet'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/shared/states'
import { useStops, useTrip } from '@/hooks/useTrip'
import { useTripMutation } from '@/hooks/useTripMutation'
import type { Stop } from '@/lib/data'
import { legUrl, routeUrl, waypointNote } from '@/lib/maps/googleMapsUrls'
import { needsRenormalise, positionBetween } from '@/lib/route/position'

export default function RoutePage() {
  const tripId = String(useParams<{ tripId: string }>().tripId)
  const { trip } = useTrip(tripId)
  const query = useStops(tripId)
  const mutation = useTripMutation(tripId)
  const client = useQueryClient()
  const [draft, setDraft] = useState<StopDraft | null>(null)
  const [modeFor, setModeFor] = useState<Stop | null>(null)
  const [ideasFor, setIdeasFor] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  if (!trip) return null

  const stops = query.data ?? []
  const readOnly = trip.status === 'closed'
  const note = waypointNote(stops.length)
  // looked up by id so the sheet shows what was just saved
  const ideasStop = stops.find((s) => s.id === ideasFor)

  // suggestions rank nearest to a neighbouring stop's position
  const coordsOf = (s?: { lat?: number | null; lng?: number | null }) =>
    s?.lat != null && s?.lng != null ? { lat: s.lat, lng: s.lng } : null

  const insertAt = (index: number) => {
    const prev = stops[index - 1]
    const next = stops[index]
    setDraft({
      kind: 'new',
      position: positionBetween(prev.position, next.position),
      after: prev.name,
      before: next.name,
      bias: coordsOf(prev),
    })
  }

  const renormaliseIfTight = (position: number) => {
    if (stops.some((s) => needsRenormalise(s.position, position)))
      mutation.mutate((r) => r.renormaliseStops(tripId))
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = stops.findIndex((s) => s.id === active.id)
    // the start and destination stay first and last
    const to = Math.min(Math.max(stops.findIndex((s) => s.id === over.id), 1), stops.length - 2)
    if (from === to) return
    const order = arrayMove(stops, from, to)
    const moved = order[to]
    const position = positionBetween(order[to - 1].position, order[to + 1].position)
    client.setQueryData(['stops', tripId], order.map((s) => (s.id === moved.id ? { ...s, position } : s)))
    mutation.mutate((r) => r.upsertStop(tripId, { ...moved, position }), {
      onSuccess: () => renormaliseIfTight(position),
    })
  }

  return (
    <>
      <PageHeader
        title="Route"
        subtitle={`${stops.length} stops · ${Math.max(stops.length - 1, 0)} legs`}
      >
        {!readOnly && stops.length >= 2 && (
          <Button
            className="h-9 rounded-md bg-accent font-bold text-accent-foreground hover:bg-accent/85"
            onClick={() => insertAt(stops.length - 1)}
          >
            <Plus /> Add stop
          </Button>
        )}
      </PageHeader>

      {/* phones: map above the timeline; desktop: timeline left, map sticky on the right */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        {stops.length > 0 && (
          <div className="flex w-full max-w-2xl flex-col gap-2 lg:sticky lg:top-6 lg:order-2">
            <RouteMapSection stops={stops} />
            {stops.length >= 2 && (
              <a
                href={routeUrl(stops)}
                target="_blank"
                rel="noopener"
                className="flex h-10 items-center justify-center gap-2 rounded-lg border bg-card text-sm font-bold text-accent-text"
              >
                Open in Google Maps <ExternalLink className="size-4" aria-hidden />
              </a>
            )}
            {note && <p className="text-center text-xs text-muted-foreground">{note}</p>}
          </div>
        )}

        {query.isPending ? (
          <ListSkeleton rows={5} />
        ) : query.isError ? (
          <ErrorState onRetry={() => query.refetch()} />
        ) : stops.length === 0 ? (
          <EmptyState Icon={MapPin} title="No stops yet" text="The route appears here." />
        ) : (
          <DndContext id="route" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={stops.map((s) => s.id)} strategy={verticalListSortingStrategy}>
              <div className="w-full max-w-2xl">
                {stops.map((stop, i) => {
                  const end = i === 0 ? 'start' : i === stops.length - 1 ? 'finish' : null
                  return (
                    <Fragment key={stop.id}>
                      {i > 0 && (
                        <LegConnector
                          mode={stop.modeFromPrev}
                          from={stops[i - 1].name}
                          to={stop.name}
                          mapsUrl={legUrl(stops[i - 1], stop, stop.modeFromPrev)}
                          readOnly={readOnly}
                          onPickMode={() => setModeFor(stop)}
                          onInsert={() => insertAt(i)}
                        />
                      )}
                      <StopCard
                        stop={stop}
                        end={end}
                        readOnly={readOnly}
                        onEdit={() =>
                          setDraft({
                            kind: 'edit',
                            stop,
                            removable: end === null,
                            hasLeg: i > 0,
                            bias: coordsOf(stops[i - 1]) ?? coordsOf(stop),
                          })
                        }
                        onIdeas={() => setIdeasFor(stop.id)}
                      />
                    </Fragment>
                  )
                })}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>

      {draft && (
        <StopSheet tripId={tripId} draft={draft} onClose={() => setDraft(null)} onInserted={renormaliseIfTight} />
      )}
      {ideasStop && (
        <BottomSheet
          open
          onClose={() => setIdeasFor(null)}
          title={`Ideas for ${ideasStop.name}`}
          // the title stays put while the list scrolls; on desktop it is a centred dialog
          className="overflow-hidden lg:max-w-[520px] lg:rounded-xl lg:data-[side=bottom]:top-1/2 lg:data-[side=bottom]:bottom-auto lg:data-[side=bottom]:max-h-[85dvh] lg:data-[side=bottom]:-translate-y-1/2 lg:data-[side=bottom]:border lg:data-[side=bottom]:data-ending-style:-translate-y-[45%] lg:data-[side=bottom]:data-starting-style:-translate-y-[45%]"
          bodyClassName="min-h-0 overflow-y-auto overscroll-contain"
        >
          <SuggestionsBody tripId={tripId} stop={ideasStop} />
        </BottomSheet>
      )}
      {modeFor && (
        <BottomSheet open onClose={() => setModeFor(null)} title={`Getting to ${modeFor.name}`}>
          <ModePicker
            value={modeFor.modeFromPrev}
            onChange={(modeFromPrev) => {
              mutation.mutate((r) => r.upsertStop(tripId, { ...modeFor, modeFromPrev }))
              setModeFor(null)
            }}
          />
        </BottomSheet>
      )}
    </>
  )
}
