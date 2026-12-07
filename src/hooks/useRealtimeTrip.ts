'use client'

import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { repo } from '@/lib/data'
import { tripKeys } from './useTripMutation'

export function useRealtimeTrip(tripId: string) {
  const client = useQueryClient()
  useEffect(
    () =>
      repo.subscribe(tripId, () => {
        for (const queryKey of tripKeys(tripId)) client.invalidateQueries({ queryKey })
      }),
    [client, tripId],
  )
}
