'use client'

import { Input } from '@/components/ui/input'
import { formatMoney } from '@/lib/money/format'
import { cn } from '@/lib/utils'

export function ExactInput({
  name,
  value,
  onChange,
}: {
  name: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <Input
      aria-label={`${name}'s share`}
      inputMode="decimal"
      placeholder="0"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-24 rounded-xl bg-card text-right font-bold"
    />
  )
}

export function Remaining({ diff, currency }: { diff: number; currency: string }) {
  return (
    <p
      role="status"
      className={cn(
        'rounded-xl px-3 py-2 text-center text-sm font-bold',
        diff === 0 ? 'bg-success-soft text-success-fg' : 'bg-danger-soft text-danger',
      )}
    >
      {diff === 0
        ? 'Shares match the total'
        : diff > 0
          ? `${formatMoney(diff, currency)} left to assign`
          : `${formatMoney(-diff, currency)} over the total`}
    </p>
  )
}
