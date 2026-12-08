import type { Payment } from '@/lib/data'
import type { Transfer } from '@/lib/money/types'

/**
 * Groups what `settle()` still asks for and what is already marked paid into the
 * viewer's own payments and everyone else's. Amounts are passed through untouched.
 */
export function settleView(transfers: Transfer[], payments: Payment[], meId: string) {
  const involves = (t: Transfer) => t.from === meId || t.to === meId
  const group = (mine: boolean) => ({
    due: transfers.filter((t) => involves(t) === mine),
    done: payments.filter((p) => involves(p) === mine),
  })
  return {
    mine: group(true),
    others: group(false),
    settled: payments.length,
    total: payments.length + transfers.length,
  }
}
