import { formatMoney } from '@/lib/money/format'

export type ActivityItem = {
  id?: string
  kind: string
  /** member id (or a name); null when the member was removed */
  actor: string | null
  payload: Record<string, unknown> | null
  at: string
}

/** "added Dinner · ₹2,400" — the part of the sentence after the actor's name. */
export function describeActivity(
  item: ActivityItem,
  nameOf: (id: string) => string,
  currency: string,
): string {
  const p = item.payload ?? {}
  const str = (key: string, fallback: string) => {
    const value = p[key]
    return typeof value === 'string' && value ? value : fallback
  }
  const money = typeof p.amount_minor === 'number' ? ` · ${formatMoney(p.amount_minor, currency)}` : ''
  const member = (key: string) => (typeof p[key] === 'string' ? nameOf(p[key]) : 'someone')

  switch (item.kind) {
    case 'trip_created':
      return 'created the trip'
    case 'trip_closed':
      return 'closed the trip'
    case 'trip_reopened':
      return 'reopened the trip'
    case 'expense_added':
      return `added ${str('title', 'an expense')}${money}`
    case 'expense_updated':
      return `updated ${str('title', 'an expense')}${money}`
    case 'expense_deleted':
      return `deleted ${str('title', 'an expense')}`
    case 'stop_added':
      return `added the stop ${str('name', '')}`.trim()
    case 'stop_updated':
      return `updated the stop ${str('name', '')}`.trim()
    case 'stop_deleted':
      return `removed the stop ${str('name', '')}`.trim()
    case 'member_joined':
      return 'joined the trip'
    // logged against the admin who made the change
    case 'member_left':
      return `marked ${member('member')} as left`
    case 'member_returned':
      return `marked ${member('member')} as back`
    case 'guest_added':
      return `added ${str('name', 'a guest')}`
    case 'role_changed':
      return `made ${member('member')} ${p.role === 'admin' ? 'an admin' : 'a member'}`
    case 'payment_recorded':
      return `recorded ${member('from')} paying ${member('to')}${money}`
    case 'payment_undone':
      return `undid ${member('from')} paying ${member('to')}${money}`
    default:
      return 'made a change'
  }
}

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
]

export function relativeTime(at: string, now: number = Date.now()): string {
  const seconds = Math.round((new Date(at).getTime() - now) / 1000)
  if (Number.isNaN(seconds)) return ''
  const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  for (const [unit, size] of STEPS)
    if (Math.abs(seconds) >= size) return format.format(Math.trunc(seconds / size), unit)
  return 'just now'
}
