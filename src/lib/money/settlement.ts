import type { Transfer } from './types'

/**
 * Greedy minimisation: repeatedly match the largest creditor with the largest
 * debtor (ties broken by id). Each step zeroes at least one party, so the
 * result has at most (non-zero parties − 1) transfers. Cycles vanish because
 * only net balances are used.
 */
export function settle(balances: Map<string, number>): Transfer[] {
  let sum = 0
  const creditors: { id: string; amt: number }[] = []
  const debtors: { id: string; amt: number }[] = []
  for (const [id, v] of balances) {
    if (!Number.isInteger(v)) throw new Error(`non-integer balance for ${id}`)
    sum += v
    if (v > 0) creditors.push({ id, amt: v })
    else if (v < 0) debtors.push({ id, amt: -v })
  }
  if (sum !== 0) throw new Error(`balances must sum to zero (got ${sum})`)

  const largest = (xs: { id: string; amt: number }[]) =>
    xs.reduce((best, x) => (x.amt > best.amt || (x.amt === best.amt && x.id < best.id) ? x : best))

  const out: Transfer[] = []
  while (creditors.length && debtors.length) {
    const c = largest(creditors)
    const d = largest(debtors)
    const amount = Math.min(c.amt, d.amt)
    out.push({ from: d.id, to: c.id, amount })
    c.amt -= amount
    d.amt -= amount
    if (c.amt === 0) creditors.splice(creditors.indexOf(c), 1)
    if (d.amt === 0) debtors.splice(debtors.indexOf(d), 1)
  }
  return out
}
