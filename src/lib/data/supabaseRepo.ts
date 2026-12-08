import type { SupabaseClient } from '@supabase/supabase-js'
import { createBrowserClient } from '@/lib/supabase/client'
import { rpc, toDbError } from '@/lib/db/rpc'
import type { Tables } from '@/lib/db/types'
import type { Category } from '@/lib/money/types'
import { parseSuggestions } from '@/lib/suggest/suggestions'
import { RepoError, type RepoErrorCode, type TripRepo } from './repo'
import { sortMyTrips, summariseTrip } from './myTrips'
import type { MyTripSummary, Role, SplitType, Stop, TravelMode, Trip, TripExpense, TripMember } from './types'

// avatar palette index (1..4) <-> the colour stored in members.color
const AVATARS = ['#6366F1', '#EC4899', '#14B8A6', '#F59E0B']
const IST_OFFSET_MS = 330 * 60 * 1000

/** timestamptz -> 'YYYY-MM-DDTHH:mm' in trip-local (Asia/Kolkata) time, as the UI expects */
const toLocalInput = (iso: string | null) =>
  iso ? new Date(new Date(iso).getTime() + IST_OFFSET_MS).toISOString().slice(0, 16) : null
/** 'YYYY-MM-DDTHH:mm' (trip-local) -> timestamptz string */
const fromLocalInput = (local: string | null) =>
  local ? (local.length === 16 ? `${local}:00+05:30` : local) : null

async function run<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof Error && e.name === 'DbError') {
      const code = (e as { code?: string }).code as RepoErrorCode | 'unknown'
      if (code === 'unknown') throw new Error('Something went wrong. Please try again.')
      throw new RepoError(code)
    }
    throw e
  }
}

type ExpenseRow = Tables<'expenses'> & {
  expense_shares: Pick<Tables<'expense_shares'>, 'member_id' | 'amount_minor'>[] | null
}

/** What the `preview_join` function returns. */
type JoinPreviewRow = {
  trip_id: string
  name: string
  inviter: string
  route: string[]
  member_names: string[]
  start_date: string
  end_date: string
  already_member: boolean
}

function must<T>(res: { data: T | null; error: { message?: string } | null }): T {
  if (res.error) throw toDbError(res.error)
  return res.data as T
}

export function createSupabaseRepo(getClient: () => SupabaseClient = createBrowserClient): TripRepo {
  const db = () => getClient()
  let signingIn: Promise<string> | null = null

  const ensureUser = (): Promise<string> => {
    signingIn ??= (async () => {
      const auth = db().auth
      const { data } = await auth.getSession()
      if (data.session) return data.session.user.id
      const res = await auth.signInAnonymously()
      if (res.error || !res.data.user) throw new Error('Could not start a session. Please try again.')
      return res.data.user.id
    })().finally(() => {
      signingIn = null
    })
    return signingIn
  }

  const mapTrip = (r: Tables<'trips'>): Trip => ({
    id: r.id,
    name: r.name,
    origin: r.origin,
    destination: r.destination,
    startDate: r.start_date,
    endDate: r.end_date,
    currency: r.currency,
    joinCode: r.join_code,
    status: r.status as Trip['status'],
    closedAt: r.closed_at,
  })
  const mapMember = (r: Tables<'members'>): TripMember => ({
    id: r.id,
    name: r.display_name,
    role: r.role as Role,
    userId: r.user_id,
    color: Math.max(1, AVATARS.indexOf(String(r.color).toUpperCase()) + 1),
    joinedAt: r.joined_at,
    leftAt: r.left_at,
    upiVpa: r.upi_vpa ?? null,
  })
  const mapStop = (r: Tables<'stops'>): Stop => ({
    id: r.id,
    position: r.position,
    name: r.name,
    arriveAt: toLocalInput(r.arrive_at),
    departAt: toLocalInput(r.depart_at),
    notes: r.notes ?? '',
    modeFromPrev: (r.mode_from_prev as TravelMode | null) ?? null,
    lat: r.lat ?? null,
    lng: r.lng ?? null,
    suggestions: r.suggestions ? parseSuggestions(JSON.stringify(r.suggestions)) : null,
    version: r.version,
  })
  const mapExpense = (r: ExpenseRow): TripExpense => ({
    id: r.id,
    title: r.title,
    amount: r.amount_minor,
    paidBy: r.paid_by,
    spentOn: r.spent_on,
    category: r.category as Category,
    isFixed: r.is_fixed,
    splitType: r.split_type as SplitType,
    version: r.version,
    shares: (r.expense_shares ?? []).map((s) => ({ memberId: s.member_id, amount: s.amount_minor })),
  })

  return {
    async currentUserId() {
      const { data } = await db().auth.getSession()
      return data.session?.user.id ?? null
    },
    ensureUser,

    subscribe(tripId, onChange) {
      let cancelled = false
      let teardown: (() => void) | null = null
      void ensureUser()
        .then(() => {
          if (cancelled) return
          const client = db()
          const channel = client.channel(`trip:${tripId}`)
          const filtered = { event: '*', schema: 'public', filter: `trip_id=eq.${tripId}` } as const
          for (const table of ['trips', 'members', 'stops', 'expenses', 'settlements_paid', 'activity']) {
            const f = table === 'trips' ? { ...filtered, filter: `id=eq.${tripId}` } : filtered
            channel.on('postgres_changes', { ...f, table }, () => onChange())
          }
          // expense_shares has no trip_id column: unfiltered, but RLS only delivers member-visible rows
          channel.on('postgres_changes', { event: '*', schema: 'public', table: 'expense_shares' }, () => onChange())
          channel.subscribe()
          teardown = () => void client.removeChannel(channel)
        })
        .catch(() => {
          // realtime is best-effort; refetch on focus and after writes still keep data fresh
        })
      return () => {
        cancelled = true
        teardown?.()
      }
    },

    async listMyTrips() {
      // no anonymous sign-in just to list: without a session there are no trips
      const { data: session } = await db().auth.getSession()
      const userId = session.session?.user.id
      if (!userId) return []
      const client = db()
      // RLS limits every select to trips the user is a member of
      const [trips, members, expenses, payments, activity] = await Promise.all([
        client.from('trips').select('*'),
        client.from('members').select('*'),
        client.from('expenses').select('*, expense_shares(member_id, amount_minor)').is('deleted_at', null),
        client.from('settlements_paid').select('trip_id, from_member, to_member, amount_minor'),
        client.from('activity').select('trip_id, at').order('at', { ascending: false }).limit(500),
      ])
      const rows = {
        trips: must<Tables<'trips'>[]>(trips),
        members: must<Tables<'members'>[]>(members),
        expenses: must<ExpenseRow[]>(expenses),
        payments: must<Pick<Tables<'settlements_paid'>, 'trip_id' | 'from_member' | 'to_member' | 'amount_minor'>[]>(payments),
        activity: must<Pick<Tables<'activity'>, 'trip_id' | 'at'>[]>(activity),
      }
      const out: MyTripSummary[] = []
      for (const t of rows.trips) {
        const summary = summariseTrip({
          trip: mapTrip(t),
          members: rows.members.filter((m) => m.trip_id === t.id).map(mapMember),
          expenses: rows.expenses.filter((e) => e.trip_id === t.id).map(mapExpense),
          payments: rows.payments
            .filter((p) => p.trip_id === t.id)
            .map((p) => ({ from: p.from_member, to: p.to_member, amount: p.amount_minor })),
          lastActivityAt: rows.activity.find((a) => a.trip_id === t.id)?.at ?? null,
          userId,
        })
        if (summary) out.push(summary)
      }
      return sortMyTrips(out)
    },
    async getTrip(tripId) {
      await ensureUser()
      const data = must(await db().from('trips').select('*').eq('id', tripId).maybeSingle())
      return data ? mapTrip(data) : null
    },
    async listMembers(tripId) {
      await ensureUser()
      const data = must(await db().from('members').select('*').eq('trip_id', tripId).order('joined_at').order('id'))
      return (data ?? []).map(mapMember)
    },
    async listStops(tripId) {
      await ensureUser()
      const data = must(await db().from('stops').select('*').eq('trip_id', tripId).order('position'))
      return (data ?? []).map(mapStop)
    },
    async listExpenses(tripId) {
      await ensureUser()
      const data = must(
        await db()
          .from('expenses')
          .select('*, expense_shares(member_id, amount_minor)')
          .eq('trip_id', tripId)
          .is('deleted_at', null)
          .order('spent_on')
          .order('created_at'),
      )
      return (data ?? []).map(mapExpense)
    },
    async listPayments(tripId) {
      await ensureUser()
      const data = must(await db().from('settlements_paid').select('*').eq('trip_id', tripId).order('paid_at'))
      return (data ?? []).map((r: Tables<'settlements_paid'>) => ({
        id: r.id,
        from: r.from_member,
        to: r.to_member,
        amount: r.amount_minor,
        paidAt: r.paid_at,
        recordedBy: r.recorded_by,
      }))
    },
    async listActivity(tripId) {
      await ensureUser()
      const data = must(
        await db()
          .from('activity')
          .select('id, kind, actor, payload, at')
          .eq('trip_id', tripId)
          .order('at', { ascending: false })
          .limit(30),
      )
      return data ?? []
    },
    async previewJoin(code) {
      await ensureUser()
      const data = must<JoinPreviewRow | null>(await db().rpc('preview_join', { p_code: code }))
      if (!data) return null
      return {
        tripId: data.trip_id,
        name: data.name,
        inviter: data.inviter,
        route: data.route,
        memberNames: data.member_names,
        startDate: data.start_date,
        endDate: data.end_date,
        alreadyMember: data.already_member,
      }
    },

    createTrip: (i) =>
      run(async () => {
        await ensureUser()
        return rpc.createTrip(db(), {
          name: i.name,
          origin: i.origin,
          destination: i.destination,
          start: i.startDate,
          end: i.endDate,
          currency: i.currency,
          displayName: i.displayName,
        })
      }),
    joinTrip: (code, displayName) =>
      run(async () => {
        await ensureUser()
        return rpc.joinTrip(db(), code, displayName)
      }),

    upsertStop: (tripId, i) =>
      run(async () =>
        mapStop(
          await rpc.upsertStop(db(), {
            tripId,
            id: i.id,
            name: i.name,
            position: i.position,
            arriveAt: fromLocalInput(i.arriveAt),
            departAt: fromLocalInput(i.departAt),
            notes: i.notes || null,
            mode: i.modeFromPrev,
            lat: i.lat ?? null,
            lng: i.lng ?? null,
            version: i.version,
          }),
        ),
      ),
    deleteStop: (stopId) => run(() => rpc.deleteStop(db(), stopId)),
    renormaliseStops: (tripId) => run(() => rpc.renormaliseStops(db(), tripId)),

    saveExpense: (tripId, i) =>
      run(() =>
        rpc.saveExpense(db(), {
          tripId,
          id: i.id,
          title: i.title,
          amount: i.amount,
          category: i.category,
          spentOn: i.spentOn,
          paidBy: i.paidBy,
          splitType: i.splitType,
          isFixed: i.isFixed,
          shares: i.shares,
          version: i.version,
        }),
      ),
    deleteExpense: (id, version) => run(() => rpc.deleteExpense(db(), id, version)),

    setMemberLeft: (id, leftAt) => run(() => rpc.setMemberLeft(db(), id, leftAt)),
    setMemberRole: (id, role) => run(() => rpc.setMemberRole(db(), id, role)),
    async addGuest(tripId, name, joinedAt) {
      await run(() => rpc.addGuestMember(db(), tripId, name, joinedAt))
    },

    startDemo: (displayName) =>
      run(async () => {
        await ensureUser()
        return must(await db().rpc('clone_demo_trip', { p_display_name: displayName })) as string
      }),

    saveStopSuggestions: (stopId, suggestions) =>
      run(async () => {
        must(await db().rpc('save_stop_suggestions', { p_stop: stopId, p_data: suggestions }))
      }),
    recordPayment: (tripId, t) =>
      run(async () => {
        await rpc.recordPayment(db(), tripId, t.from, t.to, t.amount)
      }),
    undoPayment: (paymentId) => run(() => rpc.undoPayment(db(), paymentId)),
    setMyUpi: (tripId, vpa) =>
      run(async () => {
        must(await db().rpc('set_my_upi', { p_trip: tripId, p_vpa: vpa ?? '' }))
      }),

    closeTrip: (tripId) => run(() => rpc.closeTrip(db(), tripId)),
    reopenTrip: (tripId) => run(() => rpc.reopenTrip(db(), tripId)),
  }
}
