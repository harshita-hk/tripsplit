import type { Member } from './types'

const IST_OFFSET_MS = 330 * 60 * 1000

/** Convert a YYYY-MM-DD or ISO timestamp to the trip-local (Asia/Kolkata) YYYY-MM-DD. */
export function toLocalDay(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const t = new Date(value).getTime()
  if (Number.isNaN(t)) throw new Error(`invalid date: ${value}`)
  return new Date(t + IST_OFFSET_MS).toISOString().slice(0, 10)
}

export function isActiveOn(m: Member, day: string): boolean {
  if (toLocalDay(m.joinedAt) > day) return false
  return m.leftAt === null || toLocalDay(m.leftAt) > day
}

/** Fixed (booked in advance) costs default to everyone who has not left; others by active date. */
export function eligibleMembers(members: Member[], day: string, isFixed: boolean): Member[] {
  return members.filter((m) => (isFixed ? m.leftAt === null : isActiveOn(m, day)))
}
