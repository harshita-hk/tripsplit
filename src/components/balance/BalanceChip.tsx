import { formatMoney } from '@/lib/money/format'
import { cn } from '@/lib/utils'

export function BalanceChip({ amount, currency }: { amount: number; currency: string }) {
  return (
    <span
      className={cn(
        'font-extrabold',
        amount > 0 ? 'text-success' : amount < 0 ? 'text-danger' : 'text-muted-foreground',
      )}
    >
      {amount > 0 ? '+' : amount < 0 ? '−' : ''}
      {formatMoney(Math.abs(amount), currency)}
    </span>
  )
}
