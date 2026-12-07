import { dayLabel } from '@/components/shared/dates'
import type { Trip, TripExpense, TripMember } from '@/lib/data'
import { formatMoney } from '@/lib/money/format'
import { CategoryIcon } from './CategoryIcon'

export function ExpenseRow({
  expense,
  members,
  trip,
  onClick,
}: {
  expense: TripExpense
  members: TripMember[]
  trip: Trip
  onClick?: () => void
}) {
  const payer = members.find((m) => m.id === expense.paidBy)?.name ?? 'Someone'
  const count = expense.shares.length
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="flex w-full items-center gap-3 p-3 text-left"
    >
      <CategoryIcon category={expense.category} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{expense.title}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {payer} paid · {dayLabel(expense.spentOn, trip.startDate)} · {count}{' '}
          {count === 1 ? 'person' : 'people'}
          {expense.isFixed && ' · Fixed'}
        </span>
      </span>
      <span className="font-extrabold">{formatMoney(expense.amount, trip.currency)}</span>
    </button>
  )
}
