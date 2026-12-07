import { describe, expect, it } from 'vitest'
import { netBalances, summary } from '../balances'
import { eligibleMembers } from '../eligibility'
import { settle } from '../settlement'
import { equalSplit } from '../split'
import type { Expense, Member } from '../types'

// Spec Section 9: Rajasthan trip. Aman, Riya, Karan from Day 1; Neha joins Day 4.
const D1 = '2026-12-01'
const D2 = '2026-12-02'
const D4 = '2026-12-04'
const mk = (id: string, name: string, joinedAt: string): Member => ({
  id,
  name,
  joinedAt,
  leftAt: null,
  role: id === 'aman' ? 'admin' : 'member',
})
const members = [mk('aman', 'Aman', D1), mk('riya', 'Riya', D1), mk('karan', 'Karan', D1), mk('neha', 'Neha', D4)]

const ids = (day: string, fixed: boolean) => eligibleMembers(members, day, fixed).map((m) => m.id)

describe('Rajasthan scenario', () => {
  // Hotel is a fixed cost, but the scenario splits it only among the three original members.
  const hotelIds = ['aman', 'riya', 'karan']
  const expenses: Expense[] = [
    { id: 'hotel', amount: 900000, paidBy: 'aman', spentOn: D1, category: 'stay', isFixed: true, shares: equalSplit(900000, hotelIds) },
    { id: 'dinner', amount: 240000, paidBy: 'riya', spentOn: D2, category: 'food', isFixed: false, shares: equalSplit(240000, ids(D2, false)) },
    { id: 'scooter', amount: 120000, paidBy: 'karan', spentOn: D4, category: 'transport', isFixed: false, shares: equalSplit(120000, ids(D4, false)) },
  ]

  it('late joiner is not eligible for the Day 2 dinner but is for the Day 4 scooter', () => {
    expect(ids(D2, false)).toEqual(['aman', 'riya', 'karan'])
    expect(ids(D4, false)).toEqual(['aman', 'riya', 'karan', 'neha'])
  })

  it('Neha consumed only her scooter share (₹300)', () => {
    const s = summary(members, expenses)
    expect(s.perPerson.find((p) => p.memberId === 'neha')).toEqual({ memberId: 'neha', paid: 0, consumed: 30000 })
  })

  it('balances', () => {
    const b = netBalances(members, expenses)
    expect(Object.fromEntries(b)).toEqual({ aman: 490000, riya: -170000, karan: -290000, neha: -30000 })
    expect([...b.values()].reduce((s, v) => s + v, 0)).toBe(0)
  })

  it('settlement has at most 3 transfers and pays Aman', () => {
    const t = settle(netBalances(members, expenses))
    expect(t.length).toBeLessThanOrEqual(3)
    expect(t).toEqual([
      { from: 'karan', to: 'aman', amount: 290000 },
      { from: 'riya', to: 'aman', amount: 170000 },
      { from: 'neha', to: 'aman', amount: 30000 },
    ])
  })

  it('summary totals', () => {
    const s = summary(members, expenses)
    expect(s.total).toBe(1260000)
    expect(s.byCategory).toMatchObject({ stay: 900000, food: 240000, transport: 120000 })
  })
})
