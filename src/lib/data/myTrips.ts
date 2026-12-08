import { netBalances } from '@/lib/money/balances'
import type { Expense } from '@/lib/money/types'
import type { MyTripSummary, Payment, Trip, TripMember } from './types'

const DEMO_TRIP_ID = 'demo'

export const isDemoTrip = (trip: Pick<Trip, 'id' | 'name'>) =>
  trip.id === DEMO_TRIP_ID || /\(demo\)\s*$/i.test(trip.name)

/** Maps one trip's raw rows to a list row, or null when `userId` is not a member of it. */
export function summariseTrip(input: {
  trip: Trip
  members: TripMember[]
  expenses: Expense[]
  payments: Pick<Payment, 'from' | 'to' | 'amount'>[]
  lastActivityAt: string | null
  userId: string
}): MyTripSummary | null {
  const { trip, members, expenses, payments, userId } = input
  const me = members.find((m) => m.userId === userId)
  if (!me) return null
  const balances = netBalances(members, expenses, payments)
  return {
    id: trip.id,
    name: trip.name,
    origin: trip.origin,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    currency: trip.currency,
    status: trip.status,
    memberCount: members.filter((m) => !m.leftAt).length,
    myMemberId: me.id,
    myBalanceMinor: balances.get(me.id) ?? 0,
    lastActivityAt: input.lastActivityAt ?? `${trip.startDate}T00:00:00+05:30`,
    isDemo: isDemoTrip(trip),
  }
}

/** Open trips first, then newest activity first; ties broken by id so the order is stable. */
export function sortMyTrips(trips: MyTripSummary[]): MyTripSummary[] {
  return [...trips].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'open' ? -1 : 1
    const byActivity = Date.parse(b.lastActivityAt) - Date.parse(a.lastActivityAt)
    return byActivity !== 0 ? byActivity : a.id < b.id ? -1 : 1
  })
}
