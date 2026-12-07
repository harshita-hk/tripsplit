import { equalSplit } from '@/lib/money/split'
import type { Category } from '@/lib/money/types'
import type { Activity, Payment, Stop, TravelMode, Trip, TripExpense, TripMember } from './types'

export const DEMO_TRIP_ID = 'demo'

export type TripRecord = {
  trip: Trip
  members: TripMember[]
  stops: Stop[]
  expenses: TripExpense[]
  // optional: data saved before these existed does not have them
  payments?: Payment[]
  activity?: Activity[]
}

const startOfDay = (day: string) => `${day}T00:00:00+05:30`

/** The Section 9 "Rajasthan Trip": Neha joins on Day 4. The local user is Aman (admin). */
export function demoTrip(userId: string): TripRecord {
  const member = (
    id: string,
    name: string,
    color: number,
    day: string,
    role: TripMember['role'] = 'member',
    uid: string | null = `user-${id}`,
  ): TripMember => ({ id, name, color, role, userId: uid, joinedAt: startOfDay(day), leftAt: null })

  const stop = (
    position: number,
    name: string,
    modeFromPrev: TravelMode | null,
    arriveAt: string | null,
    departAt: string | null,
    notes = '',
  ): Stop => ({ id: `s-${position}`, position, name, modeFromPrev, arriveAt, departAt, notes, version: 1 })

  const expense = (
    id: string,
    title: string,
    amount: number,
    category: Category,
    spentOn: string,
    paidBy: string,
    among: string[],
    isFixed = false,
  ): TripExpense => ({
    id,
    title,
    amount,
    category,
    spentOn,
    paidBy,
    isFixed,
    splitType: 'equal',
    shares: equalSplit(amount, among),
    version: 1,
  })

  const three = ['m-aman', 'm-riya', 'm-karan']

  const logged = (
    id: string,
    kind: string,
    actor: string,
    day: string,
    payload: Record<string, unknown>,
  ): Activity => ({ id, kind, actor, payload, at: `${day}T20:00:00+05:30` })

  return {
    trip: {
      id: DEMO_TRIP_ID,
      name: 'Rajasthan Trip',
      origin: 'Delhi',
      destination: 'Udaipur',
      startDate: '2026-12-01',
      endDate: '2026-12-08',
      currency: 'INR',
      joinCode: 'ABC123',
      status: 'open',
      closedAt: null,
    },
    members: [
      member('m-aman', 'Aman', 1, '2026-12-01', 'admin', userId),
      member('m-riya', 'Riya', 2, '2026-12-01'),
      member('m-karan', 'Karan', 3, '2026-12-01'),
      member('m-neha', 'Neha', 4, '2026-12-04'),
    ],
    stops: [
      stop(1, 'Delhi', null, null, '2026-12-01T06:00'),
      stop(2, 'Jaipur', 'train', '2026-12-02T10:40', '2026-12-04T09:00', 'Amber Fort, Hawa Mahal'),
      stop(3, 'Ajmer', 'car', '2026-12-04T11:10', '2026-12-05T10:00'),
      stop(4, 'Pushkar', 'car', '2026-12-05T10:30', '2026-12-07T08:00', 'Lake ghats at sunset'),
      stop(5, 'Udaipur', 'bus', '2026-12-07T13:30', '2026-12-08T18:00'),
    ],
    activity: [
      logged('a-4', 'expense_added', 'm-karan', '2026-12-04', { title: 'Scooter rental', amount_minor: 120000 }),
      logged('a-3', 'member_joined', 'm-neha', '2026-12-04', { name: 'Neha' }),
      logged('a-2', 'expense_added', 'm-riya', '2026-12-02', { title: 'Dinner at Chokhi Dhani', amount_minor: 240000 }),
      logged('a-1', 'trip_created', 'm-aman', '2026-12-01', { name: 'Rajasthan Trip' }),
    ],
    expenses: [
      expense('e-hotel', 'Hotel Pearl Palace', 900000, 'stay', '2026-12-01', 'm-aman', three, true),
      expense('e-dinner', 'Dinner at Chokhi Dhani', 240000, 'food', '2026-12-02', 'm-riya', three),
      expense('e-scooter', 'Scooter rental', 120000, 'transport', '2026-12-04', 'm-karan', [
        ...three,
        'm-neha',
      ]),
    ],
  }
}
