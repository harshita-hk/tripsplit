'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useStops, useTrip } from '@/hooks/useTrip'
import { useTripMutation } from '@/hooks/useTripMutation'
import { repo, type Stop } from '@/lib/data'
import { geocode } from '@/lib/geo/geocode'
import { appendNote, hasNoteLine, isAddedAfter, stopFromIdea, tryLine } from '@/lib/route/ideas'
import { needsRenormalise } from '@/lib/route/position'
import type { SuggestRequest, SuggestResponse } from '@/lib/suggest/suggestions'
import type { IdeaAction } from './IdeaSection'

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

/** lets an open stop editor keep up with the saved notes */
export type OnNoteAdded = (saved: Stop, line: string) => void

/**
 * The ideas for one stop and what can be done with them. Saved ideas show at once; the AI is asked
 * only for a stop that has none, or on "Refresh ideas".
 */
export function useStopIdeas(tripId: string, given: Stop, onNoteAdded?: OnNoteAdded) {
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

  // nothing can be added to a closed trip
  const placeAction: IdeaAction | undefined = canAdd
    ? {
        name: (place) => `Add ${place} to route`,
        added: (place) => isAddedAfter(stops, index, place),
        run: addToRoute,
      }
    : undefined
  const foodAction: IdeaAction | undefined = canAdd
    ? {
        name: (dish) => `Add ${dish} to notes`,
        added: (dish) => hasNoteLine(stop.notes, tryLine(dish)),
        run: addToNotes,
      }
    : undefined

  return {
    stop,
    data,
    placeAction,
    foodAction,
    adding: mutation.isPending,
    loading: query.isFetching,
    retry: () => query.refetch(),
    refresh: () => refresh.mutate(),
    refreshing: refresh.isPending,
  }
}
