import type { TripExpense, TripMember } from '@/lib/data'

/** Integer paise → "1234.50", without floating point. */
const major = (minor: number) => {
  const abs = Math.abs(minor)
  return `${minor < 0 ? '-' : ''}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

/** Quote when needed, and stop spreadsheets from running user text as a formula. */
function text(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function expensesToCsv(expenses: TripExpense[], members: TripMember[], currency: string): string {
  const names = new Map(members.map((m) => [m.id, m.name]))
  const header = [
    'Date',
    'Title',
    'Category',
    'Paid by',
    `Amount (${currency})`,
    'Split',
    'Fixed',
    ...members.map((m) => `${m.name}'s share`),
  ].map(text)

  const rows = [...expenses]
    .sort((a, b) => a.spentOn.localeCompare(b.spentOn) || a.title.localeCompare(b.title))
    .map((e) => {
      const shares = new Map(e.shares.map((s) => [s.memberId, s.amount]))
      return [
        e.spentOn,
        text(e.title),
        e.category,
        text(names.get(e.paidBy) ?? 'Unknown'),
        major(e.amount),
        e.splitType,
        e.isFixed ? 'yes' : 'no',
        ...members.map((m) => major(shares.get(m.id) ?? 0)),
      ]
    })

  return [header, ...rows].map((r) => r.join(',')).join('\r\n') + '\r\n'
}
