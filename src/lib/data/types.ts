import type { Category, Expense, Member, Transfer } from '@/lib/money/types'
import type { Suggestions } from '@/lib/suggest/suggestions'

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
  /** optional UPI ID, used for "Pay via UPI" */
  upiVpa?: string | null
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
  /** saved ideas for the place; written only through saveStopSuggestions */
  suggestions?: Suggestions | null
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

export type StopInput = Omit<Stop, 'id' | 'version' | 'suggestions'> & { id: string | null; version: number | null }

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

/** A settlement someone marked as paid. */
export type Payment = Transfer & {
  id: string
  paidAt: string
  /** member who marked it; null or missing for payments recorded before this was stored */
  recordedBy?: string | null
}

export type Activity = {
  id: string
  kind: string
  actor: string | null // member id
  payload: Record<string, unknown>
  at: string
}

/** One row of the "Your trips" list on the start page. */
export type MyTripSummary = {
  id: string
  name: string
  origin: string
  destination: string
  startDate: string
  endDate: string
  currency: string
  status: Trip['status']
  /** members who have not left */
  memberCount: number
  myMemberId: string
  /** paid − consumed, after recorded payments; integer minor units. > 0 you are owed, < 0 you owe */
  myBalanceMinor: number
  /** latest activity (ISO); falls back to the trip start when there is none */
  lastActivityAt: string
  isDemo: boolean
}
