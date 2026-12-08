import type { SupabaseClient } from '@supabase/supabase-js'
import type { Category } from '@/lib/money/types'
import type { Tables } from './types'

export type DbErrorCode =
  | 'conflict'
  | 'not_admin'
  | 'not_allowed'
  | 'not_member'
  | 'ineligible'
  | 'sum_mismatch'
  | 'trip_closed'
  | 'not_found'
  | 'invalid'
  | 'unknown'

const KNOWN: readonly DbErrorCode[] = [
  'conflict',
  'not_admin',
  'not_allowed',
  'not_member',
  'ineligible',
  'sum_mismatch',
  'trip_closed',
  'not_found',
  'invalid',
]

export const ERROR_MESSAGES: Record<DbErrorCode, string> = {
  conflict: 'Someone else just changed this — we refreshed it. Please review and try again.',
  not_admin: 'Only a trip admin can do that.',
  not_allowed: 'Only the people involved or an admin can undo that.',
  not_member: "You're not a member of this trip.",
  ineligible: "Some selected people hadn't joined yet (or had already left) on that date. Ask an admin to include them.",
  sum_mismatch: "The amounts don't add up to the total.",
  trip_closed: 'This trip is closed. Ask an admin to reopen it to make changes.',
  not_found: "We couldn't find that. It may have been deleted.",
  invalid: 'Something in that request is not valid. Please check and try again.',
  unknown: 'Something went wrong. Please try again.',
}

export class DbError extends Error {
  constructor(public readonly code: DbErrorCode, public readonly raw?: string) {
    super(ERROR_MESSAGES[code])
    this.name = 'DbError'
  }
}

export function toDbError(error: { message?: string } | null | undefined): DbError {
  const raw = error?.message ?? ''
  const code = KNOWN.find((c) => raw === c || raw.includes(c)) ?? 'unknown'
  return new DbError(code, raw)
}

export function errorMessage(e: unknown): string {
  if (e instanceof DbError) return e.message
  return ERROR_MESSAGES.unknown
}

async function call<T>(client: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await client.rpc(fn, args)
  if (error) throw toDbError(error)
  return data as T
}

export type ExpenseInput = {
  tripId: string
  id?: string | null
  title: string
  /** integer paise */
  amount: number
  category: Category
  /** YYYY-MM-DD */
  spentOn: string
  paidBy: string
  splitType: 'equal' | 'exact'
  isFixed: boolean
  /** equal: participant ids; exact: [{memberId, amount}] in paise */
  shares: { memberId: string; amount?: number }[]
  /** required when updating (id set) */
  version?: number | null
}

export type StopInput = {
  tripId: string
  id?: string | null
  name: string
  position?: number | null
  arriveAt?: string | null
  departAt?: string | null
  notes?: string | null
  mode?: 'car' | 'bus' | 'train' | 'flight' | 'bike' | 'walk' | null
  lat?: number | null
  lng?: number | null
  /** required when updating (id set) */
  version?: number | null
}

export const rpc = {
  createTrip: (
    c: SupabaseClient,
    a: { name: string; origin: string; destination: string; start: string; end: string; currency: string; displayName: string },
  ) =>
    call<string>(c, 'create_trip', {
      p_name: a.name,
      p_origin: a.origin,
      p_destination: a.destination,
      p_start: a.start,
      p_end: a.end,
      p_currency: a.currency,
      p_display_name: a.displayName,
    }),

  joinTrip: (c: SupabaseClient, code: string, displayName: string) =>
    call<string>(c, 'join_trip', { p_code: code, p_display_name: displayName }),

  setMemberLeft: (c: SupabaseClient, memberId: string, leftAt: string | null) =>
    call<void>(c, 'set_member_left', { p_member: memberId, p_left_at: leftAt }),

  setMemberRole: (c: SupabaseClient, memberId: string, role: 'admin' | 'member') =>
    call<void>(c, 'set_member_role', { p_member: memberId, p_role: role }),

  addGuestMember: (c: SupabaseClient, tripId: string, name: string, joinedAt: string | null) =>
    call<string>(c, 'add_guest_member', { p_trip: tripId, p_name: name, p_joined_at: joinedAt }),

  upsertStop: (c: SupabaseClient, s: StopInput) =>
    call<Tables<'stops'>>(c, 'upsert_stop', {
      p_trip: s.tripId,
      p_id: s.id ?? null,
      p_name: s.name,
      p_position: s.position ?? null,
      p_arrive: s.arriveAt ?? null,
      p_depart: s.departAt ?? null,
      p_notes: s.notes ?? null,
      p_mode: s.mode ?? null,
      p_lat: s.lat ?? null,
      p_lng: s.lng ?? null,
      p_version: s.version ?? null,
    }),

  deleteStop: (c: SupabaseClient, id: string) => call<void>(c, 'delete_stop', { p_id: id }),

  renormaliseStops: (c: SupabaseClient, tripId: string) => call<void>(c, 'renormalise_stops', { p_trip: tripId }),

  saveExpense: (c: SupabaseClient, e: ExpenseInput) =>
    call<string>(c, 'save_expense', {
      p_trip: e.tripId,
      p_id: e.id ?? null,
      p_title: e.title,
      p_amount: e.amount,
      p_category: e.category,
      p_spent_on: e.spentOn,
      p_paid_by: e.paidBy,
      p_split_type: e.splitType,
      p_is_fixed: e.isFixed,
      p_shares: e.shares.map((s) =>
        e.splitType === 'exact' ? { member_id: s.memberId, amount: s.amount } : { member_id: s.memberId },
      ),
      p_version: e.version ?? null,
    }),

  deleteExpense: (c: SupabaseClient, id: string, version: number) =>
    call<void>(c, 'delete_expense', { p_id: id, p_version: version }),

  closeTrip: (c: SupabaseClient, tripId: string) => call<void>(c, 'close_trip', { p_trip: tripId }),
  reopenTrip: (c: SupabaseClient, tripId: string) => call<void>(c, 'reopen_trip', { p_trip: tripId }),

  recordPayment: (c: SupabaseClient, tripId: string, from: string, to: string, amount: number) =>
    call<string>(c, 'record_payment', { p_trip: tripId, p_from: from, p_to: to, p_amount: amount }),
  undoPayment: (c: SupabaseClient, paymentId: string) => call<void>(c, 'undo_payment', { p_payment: paymentId }),
}
