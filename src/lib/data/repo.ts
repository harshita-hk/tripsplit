import type { Transfer } from '@/lib/money/types'
import type { Suggestions } from '@/lib/suggest/suggestions'
import type {
  Activity,
  CreateTripInput,
  ExpenseInput,
  JoinPreview,
  MyTripSummary,
  Payment,
  Role,
  Stop,
  StopInput,
  Trip,
  TripExpense,
  TripMember,
} from './types'

export type RepoErrorCode =
  | 'conflict'
  | 'not_member'
  | 'not_admin'
  | 'not_allowed'
  | 'ineligible'
  | 'sum_mismatch'
  | 'trip_closed'
  | 'not_found'
  | 'invalid'

const MESSAGES: Record<RepoErrorCode, string> = {
  conflict: 'Someone else just changed this — showing the latest.',
  not_member: 'You are not a member of this trip.',
  not_admin: 'Only a trip admin can do that.',
  not_allowed: 'Only the people involved or an admin can undo that.',
  ineligible: 'Someone selected was not on the trip that day. Ask an admin to include them.',
  sum_mismatch: 'Shares do not add up to the total.',
  trip_closed: 'This trip is closed. Reopen it to make changes.',
  not_found: 'That item no longer exists.',
  invalid: 'Please check the details and try again.',
}

export class RepoError extends Error {
  constructor(
    public code: RepoErrorCode,
    message?: string,
  ) {
    super(message ?? MESSAGES[code])
    this.name = 'RepoError'
  }
}

/** Method names follow the database RPCs, so a Supabase implementation drops in here. */
export interface TripRepo {
  currentUserId(): Promise<string | null>
  ensureUser(): Promise<string>
  /** Calls `onChange` whenever data for the trip may have changed. Returns unsubscribe. */
  subscribe(tripId: string, onChange: () => void): () => void

  /**
   * Trips the current user belongs to, open first then by latest activity. Never starts a session:
   * resolves to [] when nobody is signed in yet.
   */
  listMyTrips(): Promise<MyTripSummary[]>
  getTrip(tripId: string): Promise<Trip | null>
  listMembers(tripId: string): Promise<TripMember[]>
  listStops(tripId: string): Promise<Stop[]>
  listExpenses(tripId: string): Promise<TripExpense[]>
  previewJoin(code: string): Promise<JoinPreview | null>
  listPayments(tripId: string): Promise<Payment[]>
  /** newest first, at most 30 */
  listActivity(tripId: string): Promise<Activity[]>

  createTrip(input: CreateTripInput): Promise<string>
  joinTrip(code: string, displayName: string): Promise<string>

  upsertStop(tripId: string, input: StopInput): Promise<Stop>
  deleteStop(stopId: string): Promise<void>
  /** any member, also on closed trips; does not count as a route edit */
  saveStopSuggestions(stopId: string, suggestions: Suggestions): Promise<void>
  renormaliseStops(tripId: string): Promise<void>

  saveExpense(tripId: string, input: ExpenseInput): Promise<string>
  deleteExpense(expenseId: string, version: number): Promise<void>

  setMemberLeft(memberId: string, leftAt: string | null): Promise<void>
  setMemberRole(memberId: string, role: Role): Promise<void>
  addGuest(tripId: string, name: string, joinedAt: string): Promise<void>

  /** Creates the caller's own isolated copy of the Rajasthan demo trip; resolves to its id. */
  startDemo(displayName: string): Promise<string>

  /** allowed on closed trips: settling up happens after closing */
  recordPayment(tripId: string, transfer: Transfer): Promise<void>
  /** allowed for whoever marked it, the payer, the payee or an admin */
  undoPayment(paymentId: string): Promise<void>
  /** sets only the caller's own UPI ID; null clears it */
  setMyUpi(tripId: string, vpa: string | null): Promise<void>

  closeTrip(tripId: string): Promise<void>
  reopenTrip(tripId: string): Promise<void>
}
