import { toLocalDay } from '@/lib/money/eligibility'

const DAY_MS = 86_400_000
const utc = (day: string) => new Date(`${day}T00:00:00Z`)

export const todayLocal = () => toLocalDay(new Date().toISOString())

/** 1 for the first day of the trip; 0 or less for dates before it. */
export const dayNumber = (day: string, startDate: string) =>
  Math.round((utc(day).getTime() - utc(startDate).getTime()) / DAY_MS) + 1

export const formatDay = (day: string) =>
  utc(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export const dayLabel = (day: string, startDate: string) => {
  const n = dayNumber(day, startDate)
  return n >= 1 ? `Day ${n}` : 'Before trip'
}

export const formatRange = (start: string, end: string) => `${formatDay(start)} – ${formatDay(end)}`

const formatTime = (value: string) => value.slice(11, 16)

export function stayText(arriveAt: string | null, departAt: string | null): string {
  if (arriveAt && departAt) {
    const from = arriveAt.slice(0, 10)
    const to = departAt.slice(0, 10)
    if (from === to) return `${formatDay(from)} · ${formatTime(arriveAt)}–${formatTime(departAt)}`
    const nights = dayNumber(to, from) - 1
    return `${formatRange(from, to)} · ${nights} night${nights === 1 ? '' : 's'}`
  }
  if (arriveAt) return `Arrive ${formatDay(arriveAt.slice(0, 10))}, ${formatTime(arriveAt)}`
  if (departAt) return `Leave ${formatDay(departAt.slice(0, 10))}, ${formatTime(departAt)}`
  return 'No dates yet'
}
