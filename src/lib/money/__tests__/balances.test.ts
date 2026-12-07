import { describe, expect, it } from 'vitest'
import { netBalances, summary } from '../balances'
import { equalSplit } from '../split'
import type { Expense, Member } from '../types'

const mem = (id: string): Member => ({ id, name: id, joinedAt: '2026-12-01', leftAt: null, role: 'member' })
const members = ['a', 'b', 'c'].map(mem)

const exp = (over: Partial<Expense> & Pick<Expense, 'amount' | 'paidBy'>, ids: string[]): Expense => ({
  id: 'e' + Math.random(),
  spentOn: '2026-12-01',
  category: 'food',
  isFixed: false,
  shares: equalSplit(over.amount, ids),
  ...over,
})

describe('netBalances', () => {
  it('payer-only expense nets zero', () => {
    const b = netBalances(members, [exp({ amount: 500, paidBy: 'a' }, ['a'])])
    expect([...b.values()].every((v) => v === 0)).toBe(true)
    expect(b.get('a')).toBe(0)
  })

  it("payer's own share is not owed to self", () => {
    const b = netBalances(members, [exp({ amount: 300, paidBy: 'a' }, ['a', 'b', 'c'])])
    expect(b.get('a')).toBe(200)
    expect(b.get('b')).toBe(-100)
    expect(b.get('c')).toBe(-100)
  })

  it('includes members with no activity at zero', () => {
    const b = netBalances(members, [exp({ amount: 200, paidBy: 'a' }, ['a', 'b'])])
    expect(b.get('c')).toBe(0)
  })

  it('sums to zero with uneven rounding', () => {
    const b = netBalances(members, [exp({ amount: 100, paidBy: 'b' }, ['a', 'b', 'c'])])
    expect([...b.values()].reduce((s, v) => s + v, 0)).toBe(0)
    expect(b.get('b')).toBe(67) // paid 100, consumed 33 (the extra paisa goes to 'a')
  })

  it('applies recorded transfers: payer of the debt moves toward zero', () => {
    const expenses = [exp({ amount: 300, paidBy: 'a' }, ['a', 'b', 'c'])]
    const b = netBalances(members, expenses, [{ from: 'b', to: 'a', amount: 100 }])
    expect(b.get('b')).toBe(0)
    expect(b.get('a')).toBe(100)
    expect(b.get('c')).toBe(-100)
  })

  it('keeps ids that appear in expenses but not in members list', () => {
    const b = netBalances([mem('a')], [exp({ amount: 200, paidBy: 'a' }, ['a', 'ghost'])])
    expect(b.get('ghost')).toBe(-100)
  })
})

describe('summary', () => {
  const expenses = [
    exp({ amount: 300, paidBy: 'a', category: 'stay', spentOn: '2026-12-02' }, ['a', 'b', 'c']),
    exp({ amount: 90, paidBy: 'b', category: 'food', spentOn: '2026-12-01' }, ['a', 'b', 'c']),
    exp({ amount: 10, paidBy: 'b', category: 'food', spentOn: '2026-12-02' }, ['a', 'b']),
  ]
  const s = summary(members, expenses)

  it('totals', () => expect(s.total).toBe(400))
  it('byCategory has every category', () => {
    expect(s.byCategory).toEqual({ stay: 300, food: 100, transport: 0, activities: 0, shopping: 0, other: 0 })
  })
  it('byDay sorted ascending', () => {
    expect(s.byDay).toEqual([
      { day: '2026-12-01', amount: 90 },
      { day: '2026-12-02', amount: 310 },
    ])
  })
  it('perPerson paid and consumed', () => {
    const a = s.perPerson.find((p) => p.memberId === 'a')!
    expect(a).toEqual({ memberId: 'a', paid: 300, consumed: 100 + 30 + 5 })
    const c = s.perPerson.find((p) => p.memberId === 'c')!
    expect(c).toEqual({ memberId: 'c', paid: 0, consumed: 100 + 30 })
  })
})
