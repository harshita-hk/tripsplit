import type { Category, Expense, Member } from '@/lib/money/types'

export type TravelMode = 'car' | 'bus' | 'train' | 'flight' | 'bike' | 'walk'
export const TRAVEL_MODES: readonly TravelMode[] = ['car', 'bus', 'train', 'flight', 'bike', 'walk']

export type Role = Member['role']

export type Trip = {
  id: string
  name: string
  origin: string
  destination: string
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
  currency: string
  joinCode: string
  status: 'open' | 'closed'
  closedAt: string | null
}

export type TripMember = Member & {
  userId: string | null // null = guest without a device
  color: number // 1..4 → --avatar-N
}

export type Stop = {
  id: string
  position: number
  name: string
  arriveAt: string | null // YYYY-MM-DDTHH:mm (trip-local)
  departAt: string | null
  notes: string
  modeFromPrev: TravelMode | null
  /** map position; left out or null until the name has been looked up */
  lat?: number | null
  lng?: number | null
  version: number
}

export type SplitType = 'equal' | 'exact'

export type TripExpense = Expense & {
  title: string
  splitType: SplitType
  version: number
}

export type CreateTripInput = {
  name: string
  origin: string
  destination: string
  startDate: string
  endDate: string
  currency: string
  displayName: string
}

export type StopInput = Omit<Stop, 'id' | 'version'> & { id: string | null; version: number | null }

export type ExpenseInput = {
  id: string | null
  version: number | null
  title: string
  amount: number // integer paise
  category: Category
  spentOn: string
  paidBy: string
  splitType: SplitType
  isFixed: boolean
  /** exact: amounts are used; equal: only memberId matters */
  shares: { memberId: string; amount: number }[]
}

/** Public details shown on the join screen before the visitor is a member. */
export type JoinPreview = {
  tripId: string
  name: string
  inviter: string
  route: string[]
  memberNames: string[]
  startDate: string
  endDate: string
  alreadyMember: boolean
}
