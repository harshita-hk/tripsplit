'use client'

import { useQuery } from '@tanstack/react-query'
import { repo } from '@/lib/data'
import { useSession } from './useSession'

export function useTrip(tripId: string) {
  const { userId } = useSession()
  const trip = useQuery({ queryKey: ['trip', tripId], queryFn: () => repo.getTrip(tripId) })
  const members = useQuery({ queryKey: ['members', tripId], queryFn: () => repo.listMembers(tripId) })
  const me = members.data?.find((m) => m.userId === userId)
  return {
    trip: trip.data ?? null,
    members: members.data ?? [],
    me,
    isAdmin: me?.role === 'admin',
    isLoading: trip.isPending || members.isPending || userId === null,
    error: trip.error ?? members.error,
    refetch: () => Promise.all([trip.refetch(), members.refetch()]),
  }
}

export function useStops(tripId: string) {
  return useQuery({ queryKey: ['stops', tripId], queryFn: () => repo.listStops(tripId) })
}

export function useExpenses(tripId: string) {
  return useQuery({ queryKey: ['expenses', tripId], queryFn: () => repo.listExpenses(tripId) })
}

export function usePayments(tripId: string) {
  return useQuery({ queryKey: ['payments', tripId], queryFn: () => repo.listPayments(tripId) })
}

export function useActivity(tripId: string) {
  return useQuery({ queryKey: ['activity', tripId], queryFn: () => repo.listActivity(tripId) })
}

export function useJoinPreview(code: string) {
  return useQuery({ queryKey: ['join', code], queryFn: () => repo.previewJoin(code) })
}

/** The signed-in user's trips. Lists nothing (and signs nobody in) when there is no session yet. */
export function useMyTrips() {
  return useQuery({
    queryKey: ['my-trips'],
    queryFn: () => repo.listMyTrips(),
    // always fresh when the start page opens (a trip may have just been created or changed)
    staleTime: 0,
    refetchOnMount: 'always',
  })
}
