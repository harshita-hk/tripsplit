import { CATEGORIES } from './types'
import type { Category, Expense, Member, Transfer } from './types'

/** net = paid − consumed, adjusted by recorded transfers (payer's balance rises, receiver's falls). */
export function netBalances(
  members: Member[],
  expenses: Expense[],
  paid: Transfer[] = [],
): Map<string, number> {
  const net = new Map<string, number>()
  const add = (id: string, delta: number) => net.set(id, (net.get(id) ?? 0) + delta)
  for (const m of members) net.set(m.id, 0)
  for (const e of expenses) {
    add(e.paidBy, e.amount)
    for (const s of e.shares) add(s.memberId, -s.amount)
  }
  for (const t of paid) {
    add(t.from, t.amount)
    add(t.to, -t.amount)
  }
  return net
}

export function summary(
  members: Member[],
  expenses: Expense[],
): {
  total: number
  perPerson: { memberId: string; paid: number; consumed: number }[]
  byCategory: Record<Category, number>
  byDay: { day: string; amount: number }[]
} {
  const people = new Map<string, { paid: number; consumed: number }>()
  const person = (id: string) => {
    let p = people.get(id)
    if (!p) people.set(id, (p = { paid: 0, consumed: 0 }))
    return p
  }
  for (const m of members) person(m.id)
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>
  const days = new Map<string, number>()
  let total = 0
  for (const e of expenses) {
    total += e.amount
    person(e.paidBy).paid += e.amount
    for (const s of e.shares) person(s.memberId).consumed += s.amount
    byCategory[e.category] += e.amount
    days.set(e.spentOn, (days.get(e.spentOn) ?? 0) + e.amount)
  }
  return {
    total,
    perPerson: [...people].map(([memberId, p]) => ({ memberId, ...p })),
    byCategory,
    byDay: [...days]
      .map(([day, amount]) => ({ day, amount }))
      .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)),
  }
}
