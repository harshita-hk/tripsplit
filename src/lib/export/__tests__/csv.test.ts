import { describe, expect, it } from 'vitest'
import type { TripExpense, TripMember } from '@/lib/data'
import { expensesToCsv } from '../csv'

const member = (id: string, name: string): TripMember => ({
  id,
  name,
  userId: null,
  color: 1,
  role: 'member',
  joinedAt: '2026-12-01',
  leftAt: null,
})
const members = [member('a', 'Aman'), member('r', 'Riya, K')]
const expense = (over: Partial<TripExpense>): TripExpense => ({
  id: 'e',
  title: 'Dinner',
  amount: 100005,
  paidBy: 'a',
  spentOn: '2026-12-02',
  category: 'food',
  isFixed: false,
  splitType: 'exact',
  version: 1,
  shares: [{ memberId: 'a', amount: 100005 }],
  ...over,
})

describe('expensesToCsv', () => {
  it('writes rupees with two decimals and quotes commas and quotes', () => {
    const csv = expensesToCsv([expense({ title: 'The "best", dinner' })], members, 'INR')
    const [header, row] = csv.split('\r\n')
    expect(header).toBe('Date,Title,Category,Paid by,Amount (INR),Split,Fixed,Aman\'s share,"Riya, K\'s share"')
    expect(row).toBe('2026-12-02,"The ""best"", dinner",food,Aman,1000.05,exact,no,1000.05,0.00')
  })

  it('neutralises formulas and sorts by date', () => {
    const csv = expensesToCsv(
      [expense({ title: '=HYPERLINK(1)' }), expense({ title: 'Early', spentOn: '2026-12-01' })],
      members,
      'INR',
    )
    expect(csv.split('\r\n')[1]).toContain('Early')
    expect(csv.split('\r\n')[2]).toContain("'=HYPERLINK(1)")
  })

  it('keeps just the header when there are no expenses', () => {
    expect(expensesToCsv([], members, 'INR').trim().split('\r\n')).toHaveLength(1)
  })
})
