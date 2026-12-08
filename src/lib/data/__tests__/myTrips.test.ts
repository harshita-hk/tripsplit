import { describe, expect, it } from 'vitest'
import { equalSplit } from '@/lib/money/split'
import type { Expense } from '@/lib/money/types'
import { isDemoTrip, sortMyTrips, summariseTrip } from '../myTrips'
import type { MyTripSummary, Trip, TripMember } from '../types'

const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't1',
  name: 'Goa',
  origin: 'Pune',
  destination: 'Goa',
  startDate: '2026-12-01',
  endDate: '2026-12-05',
  currency: 'INR',
  joinCode: 'ABC234',
  status: 'open',
  closedAt: null,
  ...over,
})
const member = (id: string, userId: string | null, leftAt: string | null = null): TripMember => ({
  id,
  name: id,
  role: 'member',
  userId,
  color: 1,
  joinedAt: '2026-12-01T00:00:00+05:30',
  leftAt,
})
const expense = (amount: number, paidBy: string, ids: string[]): Expense => ({
  id: `e-${amount}-${paidBy}`,
  amount,
  paidBy,
  spentOn: '2026-12-02',
  category: 'food',
  isFixed: false,
  shares: equalSplit(amount, ids),
})

describe('summariseTrip', () => {
  const members = [member('a', 'u-a'), member('b', 'u-b'), member('c', null), member('d', 'u-d', '2026-12-04T00:00:00+05:30')]

  it('is null when the user is not a member', () => {
    expect(summariseTrip({ trip: trip(), members, expenses: [], payments: [], lastActivityAt: null, userId: 'u-x' })).toBeNull()
  })

  it('computes my balance as paid minus consumed', () => {
    const expenses = [expense(300, 'a', ['a', 'b', 'c'])]
    const mine = (userId: string) =>
      summariseTrip({ trip: trip(), members, expenses, payments: [], lastActivityAt: null, userId })!
    expect(mine('u-a').myBalanceMinor).toBe(200) // paid 300, share 100 → owed 200
    expect(mine('u-b').myBalanceMinor).toBe(-100) // owes 100
    expect(mine('u-a').myMemberId).toBe('a')
  })

  it('applies recorded payments', () => {
    const expenses = [expense(300, 'a', ['a', 'b', 'c'])]
    const s = summariseTrip({
      trip: trip(),
      members,
      expenses,
      payments: [{ from: 'b', to: 'a', amount: 100 }],
      lastActivityAt: null,
      userId: 'u-b',
    })!
    expect(s.myBalanceMinor).toBe(0)
  })

  it('is zero with no expenses', () => {
    expect(
      summariseTrip({ trip: trip(), members, expenses: [], payments: [], lastActivityAt: null, userId: 'u-a' })!.myBalanceMinor,
    ).toBe(0)
  })

  it('counts only members who have not left', () => {
    expect(
      summariseTrip({ trip: trip(), members, expenses: [], payments: [], lastActivityAt: null, userId: 'u-a' })!.memberCount,
    ).toBe(3)
  })

  it('falls back to the trip start when there is no activity', () => {
    const s = summariseTrip({ trip: trip(), members, expenses: [], payments: [], lastActivityAt: null, userId: 'u-a' })!
    expect(s.lastActivityAt.startsWith('2026-12-01')).toBe(true)
    const t = summariseTrip({
      trip: trip(),
      members,
      expenses: [],
      payments: [],
      lastActivityAt: '2026-12-03T10:00:00Z',
      userId: 'u-a',
    })!
    expect(t.lastActivityAt).toBe('2026-12-03T10:00:00Z')
  })

  it('flags demo trips', () => {
    expect(isDemoTrip({ id: 'x', name: 'Rajasthan Trip (Demo)' })).toBe(true)
    expect(isDemoTrip({ id: 'demo', name: 'Rajasthan Trip' })).toBe(true)
    expect(isDemoTrip({ id: 'x', name: 'Demo day in Goa' })).toBe(false)
  })
})

describe('sortMyTrips', () => {
  const row = (id: string, status: 'open' | 'closed', lastActivityAt: string): MyTripSummary => ({
    id,
    name: id,
    origin: '',
    destination: '',
    startDate: '2026-12-01',
    endDate: '2026-12-02',
    currency: 'INR',
    status,
    memberCount: 1,
    myMemberId: 'm',
    myBalanceMinor: 0,
    lastActivityAt,
    isDemo: false,
  })

  it('puts open trips first, then newest activity', () => {
    const sorted = sortMyTrips([
      row('closed-new', 'closed', '2026-12-09T00:00:00Z'),
      row('open-old', 'open', '2026-12-01T00:00:00Z'),
      row('open-new', 'open', '2026-12-05T00:00:00Z'),
    ])
    expect(sorted.map((t) => t.id)).toEqual(['open-new', 'open-old', 'closed-new'])
  })

  it('does not mutate its input and is stable on ties', () => {
    const input = [row('b', 'open', '2026-12-01T00:00:00Z'), row('a', 'open', '2026-12-01T00:00:00Z')]
    expect(sortMyTrips(input).map((t) => t.id)).toEqual(['a', 'b'])
    expect(input.map((t) => t.id)).toEqual(['b', 'a'])
  })
})
