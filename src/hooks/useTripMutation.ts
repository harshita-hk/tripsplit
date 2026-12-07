'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { repo, type TripRepo } from '@/lib/data'

export const tripKeys = (tripId: string) =>
  ['trip', 'members', 'stops', 'expenses', 'payments', 'activity'].map((k) => [k, tripId])

/**
 * Runs any repo write. Errors become toasts and the trip is refetched afterwards,
 * so a conflicting edit always leaves fresh data on screen.
 */
export function useTripMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (write: (r: TripRepo) => Promise<unknown>) => write(repo),
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Something went wrong.'),
    onSettled: () =>
      Promise.all(tripKeys(tripId).map((queryKey) => client.invalidateQueries({ queryKey }))),
  })
}
