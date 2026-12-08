import { eligibleMembers, toLocalDay } from '@/lib/money/eligibility'
import { equalSplit, validateExact } from '@/lib/money/split'
import { parseSuggestions } from '@/lib/suggest/suggestions'
import { isValidVpa } from '@/lib/upi'
import { sortMyTrips, summariseTrip } from './myTrips'
import { RepoError, type TripRepo } from './repo'
import { DEMO_TRIP_ID, demoTrip, type TripRecord } from './seed'
import type { Stop, TripMember } from './types'

const DATA_KEY = 'tripsplit.mock.v1'
const USER_KEY = 'tripsplit.mock.uid'
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

type KeyValue = Pick<Storage, 'getItem' | 'setItem'>
type Db = Record<string, TripRecord>

function memoryStorage(): KeyValue {
  const map = new Map<string, string>()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) }
}

function browserStorage(): KeyValue {
  try {
    if (typeof window !== 'undefined') return window.localStorage
  } catch {
    // storage blocked: fall back to memory
  }
  return memoryStorage()
}

const newId = () => crypto.randomUUID()

export function createMockRepo(
  storageOverride?: KeyValue,
  now: () => Date = () => new Date(),
): TripRepo {
  let cached: KeyValue | null = storageOverride ?? null
  const storage = () => (cached ??= browserStorage())
  const listeners = new Set<() => void>()

  const userId = () => {
    let id = storage().getItem(USER_KEY)
    if (!id) storage().setItem(USER_KEY, (id = newId()))
    return id
  }

  const load = (): Db => {
    const raw = storage().getItem(DATA_KEY)
    if (raw) {
      try {
        return JSON.parse(raw) as Db
      } catch {
        // corrupted data: reseed below
      }
    }
    const db: Db = { [DEMO_TRIP_ID]: demoTrip(userId()) }
    storage().setItem(DATA_KEY, JSON.stringify(db))
    return db
  }

  /** Read, change and persist in one synchronous step; nothing is saved if `fn` throws. */
  const write = <T>(fn: (db: Db) => T): T => {
    const db = load()
    const result = fn(db)
    storage().setItem(DATA_KEY, JSON.stringify(db))
    listeners.forEach((l) => l())
    return result
  }

  const record = (db: Db, tripId: string) => {
    const r = db[tripId]
    if (!r) throw new RepoError('not_found', 'Trip not found.')
    return r
  }

  const findBy = (db: Db, has: (r: TripRecord) => boolean) => {
    const r = Object.values(db).find(has)
    if (!r) throw new RepoError('not_found')
    return r
  }

  const me = (r: TripRecord): TripMember => {
    const m = r.members.find((x) => x.userId === userId())
    if (!m) throw new RepoError('not_found', 'You are not a member of this trip.')
    return m
  }

  const requireAdmin = (r: TripRecord) => {
    if (me(r).role !== 'admin') throw new RepoError('not_admin')
  }

  const requireOpen = (r: TripRecord) => {
    if (r.trip.status === 'closed') throw new RepoError('trip_closed')
  }

  /** Mirrors private.log_activity in the database. */
  const log = (r: TripRecord, kind: string, payload: Record<string, unknown> = {}, actor?: string) => {
    r.activity = [
      { id: newId(), kind, actor: actor ?? me(r).id, payload, at: now().toISOString() },
      ...(r.activity ?? []),
    ].slice(0, 100)
  }

  const nextColor = (r: TripRecord) => (r.members.length % 4) + 1
  const byPosition = (a: Stop, b: Stop) => a.position - b.position
  const byCode = (db: Db, code: string) =>
    Object.values(db).find((r) => r.trip.joinCode === code.trim().toUpperCase())

  return {
    async currentUserId() {
      return userId()
    },
    async ensureUser() {
      return userId()
    },
    subscribe(_tripId, onChange) {
      listeners.add(onChange)
      // other tabs of the same browser stand in for realtime
      const onStorage = (e: StorageEvent) => e.key === DATA_KEY && onChange()
      if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
      return () => {
        listeners.delete(onChange)
        if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
      }
    },

    async listMyTrips() {
      const uid = userId()
      const out = Object.values(load()).flatMap((r) => {
        const summary = summariseTrip({
          trip: r.trip,
          members: r.members,
          expenses: r.expenses,
          payments: r.payments ?? [],
          lastActivityAt: r.activity?.[0]?.at ?? null,
          userId: uid,
        })
        return summary ? [summary] : []
      })
      return sortMyTrips(out)
    },
    async getTrip(tripId) {
      return load()[tripId]?.trip ?? null
    },
    async listMembers(tripId) {
      return load()[tripId]?.members ?? []
    },
    async listStops(tripId) {
      return [...(load()[tripId]?.stops ?? [])].sort(byPosition)
    },
    async listExpenses(tripId) {
      return load()[tripId]?.expenses ?? []
    },
    async listPayments(tripId) {
      return load()[tripId]?.payments ?? []
    },
    async listActivity(tripId) {
      return (load()[tripId]?.activity ?? []).slice(0, 30)
    },
    async previewJoin(code) {
      const r = byCode(load(), code)
      if (!r) return null
      return {
        tripId: r.trip.id,
        name: r.trip.name,
        inviter: r.members.find((m) => m.role === 'admin')?.name ?? 'A friend',
        route: [...r.stops].sort(byPosition).map((s) => s.name),
        memberNames: r.members.filter((m) => !m.leftAt).map((m) => m.name),
        startDate: r.trip.startDate,
        endDate: r.trip.endDate,
        alreadyMember: r.members.some((m) => m.userId === userId()),
      }
    },

    async createTrip(input) {
      const name = input.name.trim()
      const displayName = input.displayName.trim()
      if (!name || !displayName || !input.origin.trim() || !input.destination.trim())
        throw new RepoError('invalid')
      if (!input.startDate || input.endDate < input.startDate)
        throw new RepoError('invalid', 'The end date must be on or after the start date.')
      return write((db) => {
        const id = newId()
        let joinCode: string
        do {
          joinCode = Array.from(
            { length: 6 },
            () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)],
          ).join('')
        } while (byCode(db, joinCode))
        // The creator counts from the first day even when the trip is entered late.
        const today = toLocalDay(now().toISOString())
        const joined = today < input.startDate ? today : input.startDate
        const stop = (position: number, stopName: string): Stop => ({
          id: newId(),
          position,
          name: stopName.trim(),
          arriveAt: null,
          departAt: null,
          notes: '',
          modeFromPrev: position === 1 ? null : 'car',
          version: 1,
        })
        db[id] = {
          trip: {
            id,
            name,
            origin: input.origin.trim(),
            destination: input.destination.trim(),
            startDate: input.startDate,
            endDate: input.endDate,
            currency: input.currency,
            joinCode,
            status: 'open',
            closedAt: null,
          },
          members: [
            {
              id: newId(),
              name: displayName,
              role: 'admin',
              userId: userId(),
              color: 1,
              joinedAt: `${joined}T00:00:00+05:30`,
              leftAt: null,
            },
          ],
          stops: [stop(1, input.origin), stop(2, input.destination)],
          expenses: [],
        }
        log(db[id], 'trip_created', { name })
        return id
      })
    },
    async joinTrip(code, displayName) {
      return write((db) => {
        const r = byCode(db, code)
        if (!r) throw new RepoError('not_found', 'No trip has that code.')
        if (r.members.some((m) => m.userId === userId())) return r.trip.id
        if (!displayName.trim()) throw new RepoError('invalid', 'Enter your name.')
        requireOpen(r)
        r.members.push({
          id: newId(),
          name: displayName.trim(),
          role: 'member',
          userId: userId(),
          color: nextColor(r),
          joinedAt: now().toISOString(),
          leftAt: null,
        })
        log(r, 'member_joined', { name: displayName.trim() })
        return r.trip.id
      })
    },

    async upsertStop(tripId, input) {
      return write((db) => {
        const r = record(db, tripId)
        me(r)
        requireOpen(r)
        const name = input.name.trim()
        if (!name) throw new RepoError('invalid', 'Give the stop a name.')
        if (input.arriveAt && input.departAt && input.departAt < input.arriveAt)
          throw new RepoError('invalid', 'Departure must be after arrival.')
        const { id, version, ...fields } = input
        if (id === null) {
          const created: Stop = { ...fields, name, id: newId(), version: 1 }
          r.stops.push(created)
          log(r, 'stop_added', { name })
          return created
        }
        const stop = r.stops.find((s) => s.id === id)
        if (!stop) throw new RepoError('conflict')
        if (stop.version !== version) throw new RepoError('conflict')
        // same rule as upsert_stop: keep coordinates unless new ones arrive; renaming clears them
        const renamed = name !== stop.name
        const lat = fields.lat ?? (renamed ? null : stop.lat)
        const lng = fields.lng ?? (renamed ? null : stop.lng)
        const suggestions = renamed ? null : stop.suggestions
        Object.assign(stop, fields, { name, lat, lng, suggestions, version: stop.version + 1 })
        log(r, 'stop_updated', { name })
        return stop
      })
    },
    async saveStopSuggestions(stopId, suggestions) {
      write((db) => {
        const r = findBy(db, (x) => x.stops.some((s) => s.id === stopId))
        me(r)
        const valid = parseSuggestions(JSON.stringify(suggestions))
        if (!valid) throw new RepoError('invalid')
        r.stops.find((s) => s.id === stopId)!.suggestions = valid
      })
    },
    async deleteStop(stopId) {
      write((db) => {
        const r = findBy(db, (x) => x.stops.some((s) => s.id === stopId))
        me(r)
        requireOpen(r)
        const sorted = [...r.stops].sort(byPosition)
        if (sorted[0].id === stopId || sorted[sorted.length - 1].id === stopId)
          throw new RepoError('invalid', 'The start and destination cannot be removed.')
        log(r, 'stop_deleted', { name: r.stops.find((s) => s.id === stopId)?.name })
        r.stops = r.stops.filter((s) => s.id !== stopId)
      })
    },
    async renormaliseStops(tripId) {
      write((db) => {
        const r = record(db, tripId)
        r.stops = [...r.stops].sort(byPosition).map((s, i) => ({ ...s, position: i + 1 }))
      })
    },

    async saveExpense(tripId, input) {
      return write((db) => {
        const r = record(db, tripId)
        const caller = me(r)
        requireOpen(r)
        if (!input.title.trim() || !Number.isInteger(input.amount) || input.amount <= 0)
          throw new RepoError('invalid', 'Enter a title and an amount above zero.')
        if (input.shares.length === 0) throw new RepoError('invalid', 'Pick at least one person.')
        const ids = input.shares.map((s) => s.memberId)
        const known = new Set(r.members.map((m) => m.id))
        if (new Set(ids).size !== ids.length || !ids.every((id) => known.has(id)))
          throw new RepoError('invalid')
        if (!known.has(input.paidBy)) throw new RepoError('invalid', 'Choose who paid.')
        const eligible = new Set(
          eligibleMembers(r.members, input.spentOn, input.isFixed).map((m) => m.id),
        )
        if (caller.role !== 'admin' && !ids.every((id) => eligible.has(id)))
          throw new RepoError('ineligible')
        let shares = input.shares
        if (input.splitType === 'equal') shares = equalSplit(input.amount, ids)
        else if (!validateExact(input.amount, shares).ok) throw new RepoError('sum_mismatch')

        const { id, version, ...fields } = input
        const next = { ...fields, title: input.title.trim(), shares }
        if (id === null) {
          const created = { ...next, id: newId(), version: 1 }
          r.expenses.push(created)
          log(r, 'expense_added', { title: next.title, amount_minor: next.amount })
          return created.id
        }
        const existing = r.expenses.find((e) => e.id === id)
        if (!existing || existing.version !== version) throw new RepoError('conflict')
        Object.assign(existing, next, { version: existing.version + 1 })
        log(r, 'expense_updated', { title: next.title, amount_minor: next.amount })
        return id
      })
    },
    async deleteExpense(expenseId, version) {
      write((db) => {
        const r = findBy(db, (x) => x.expenses.some((e) => e.id === expenseId))
        me(r)
        requireOpen(r)
        const existing = r.expenses.find((e) => e.id === expenseId)
        if (!existing || existing.version !== version) throw new RepoError('conflict')
        log(r, 'expense_deleted', { title: existing.title })
        r.expenses = r.expenses.filter((e) => e.id !== expenseId)
      })
    },

    async setMemberLeft(memberId, leftAt) {
      write((db) => {
        const r = findBy(db, (x) => x.members.some((m) => m.id === memberId))
        requireAdmin(r)
        const m = r.members.find((x) => x.id === memberId)!
        if (leftAt && toLocalDay(leftAt) < toLocalDay(m.joinedAt))
          throw new RepoError('invalid', 'The leaving date is before they joined.')
        if (leftAt && m.role === 'admin' && !otherAdmin(r, memberId))
          throw new RepoError('invalid', 'Make someone else an admin first.')
        m.leftAt = leftAt
        log(r, leftAt ? 'member_left' : 'member_returned', { member: memberId })
      })
    },
    async setMemberRole(memberId, role) {
      write((db) => {
        const r = findBy(db, (x) => x.members.some((m) => m.id === memberId))
        requireAdmin(r)
        if (role === 'member' && !otherAdmin(r, memberId))
          throw new RepoError('invalid', 'A trip needs at least one admin.')
        r.members.find((x) => x.id === memberId)!.role = role
        log(r, 'role_changed', { member: memberId, role })
      })
    },
    async addGuest(tripId, name, joinedAt) {
      write((db) => {
        const r = record(db, tripId)
        requireAdmin(r)
        if (!name.trim()) throw new RepoError('invalid', 'Enter a name.')
        r.members.push({
          id: newId(),
          name: name.trim(),
          role: 'member',
          userId: null,
          color: nextColor(r),
          joinedAt,
          leftAt: null,
        })
        log(r, 'guest_added', { name: name.trim() })
      })
    },

    async startDemo() {
      load() // seeds the demo trip on first use
      return DEMO_TRIP_ID
    },

    async recordPayment(tripId, { from, to, amount }) {
      write((db) => {
        const r = record(db, tripId)
        me(r)
        const known = (id: string) => r.members.some((m) => m.id === id)
        if (!Number.isInteger(amount) || amount <= 0 || from === to || !known(from) || !known(to))
          throw new RepoError('invalid')
        r.payments = [
          ...(r.payments ?? []),
          { id: newId(), from, to, amount, paidAt: now().toISOString(), recordedBy: me(r).id },
        ]
        log(r, 'payment_recorded', { from, to, amount_minor: amount })
      })
    },
    async undoPayment(paymentId) {
      write((db) => {
        const r = findBy(db, (x) => !!x.payments?.some((p) => p.id === paymentId))
        const payment = r.payments!.find((p) => p.id === paymentId)!
        const caller = me(r)
        const involved = [payment.recordedBy, payment.from, payment.to].includes(caller.id)
        if (caller.role !== 'admin' && !involved) throw new RepoError('not_allowed')
        r.payments = r.payments!.filter((p) => p.id !== paymentId)
        log(r, 'payment_undone', { from: payment.from, to: payment.to, amount_minor: payment.amount })
      })
    },
    async setMyUpi(tripId, vpa) {
      write((db) => {
        const value = vpa?.trim() || null
        if (value && !isValidVpa(value)) throw new RepoError('invalid', 'That does not look like a UPI ID.')
        me(record(db, tripId)).upiVpa = value
      })
    },

    async closeTrip(tripId) {
      write((db) => {
        const r = record(db, tripId)
        requireAdmin(r)
        r.trip.status = 'closed'
        r.trip.closedAt = now().toISOString()
        log(r, 'trip_closed')
      })
    },
    async reopenTrip(tripId) {
      write((db) => {
        const r = record(db, tripId)
        requireAdmin(r)
        r.trip.status = 'open'
        r.trip.closedAt = null
        log(r, 'trip_reopened')
      })
    },
  }
}

function otherAdmin(r: TripRecord, memberId: string) {
  return r.members.some((m) => m.id !== memberId && m.role === 'admin' && !m.leftAt)
}
