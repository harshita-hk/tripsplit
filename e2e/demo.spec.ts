import { expect, test } from '@playwright/test'
import { netBalances } from '../src/lib/money/balances'
import { formatMoney } from '../src/lib/money/format'
import { settle } from '../src/lib/money/settlement'
import { equalSplit } from '../src/lib/money/split'
import type { Expense, Member } from '../src/lib/money/types'
import { openDemo } from './helpers'

// Section 9: Aman, Riya, Karan from Day 1; Neha joins Day 4.
const m = (id: string, joinedAt: string): Member => ({ id, name: id, joinedAt, leftAt: null, role: 'member' })
const members = [m('Aman', '2026-12-01'), m('Riya', '2026-12-01'), m('Karan', '2026-12-01'), m('Neha', '2026-12-04')]
const expense = (id: string, amount: number, paidBy: string, ids: string[]): Expense => ({
  id,
  amount,
  paidBy,
  spentOn: '2026-12-01',
  category: 'other',
  isFixed: false,
  shares: equalSplit(amount, ids),
})
const expected = settle(
  netBalances(members, [
    expense('hotel', 900000, 'Aman', ['Aman', 'Riya', 'Karan']),
    expense('dinner', 240000, 'Riya', ['Aman', 'Riya', 'Karan']),
    expense('scooter', 120000, 'Karan', ['Aman', 'Riya', 'Karan', 'Neha']),
  ]),
)

test('demo trip opens, shows the route and the Section 9 settlement', async ({ page }) => {
  const base = await openDemo(page)

  await page.goto(`${base}/route`)
  const legs = page.getByRole('button', { name: /^Travel from .* to .*: .*\. Change mode$/ })
  await expect(legs).toHaveCount(4)
  await expect(legs.nth(0)).toHaveAccessibleName('Travel from Delhi to Jaipur: Train. Change mode')
  await expect(legs.nth(1)).toHaveAccessibleName('Travel from Jaipur to Ajmer: Car/Cab. Change mode')
  await expect(legs.nth(2)).toHaveAccessibleName('Travel from Ajmer to Pushkar: Car/Cab. Change mode')
  await expect(legs.nth(3)).toHaveAccessibleName('Travel from Pushkar to Udaipur: Bus. Change mode')

  await page.goto(`${base}/summary`)
  await expect(page.getByText('₹12,600').first()).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: /Settle up/ })).toContainText(
    `${expected.length} payments left`,
  )

  // the demo visitor is Aman, so payments to Aman read "pays you"
  await page.goto(`${base}/settle`)
  for (const t of expected) {
    const text = `${t.from} pays ${t.to === 'Aman' ? 'you' : t.to} ${formatMoney(t.amount, 'INR')}`
    await expect(page.getByText(text, { exact: true })).toBeVisible()
  }
  await expect(page.getByText(/ pays /)).toHaveCount(expected.length)
})
