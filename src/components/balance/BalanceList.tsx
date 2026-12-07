import { dayNumber } from '@/components/shared/dates'
import { MemberAvatar } from '@/components/shared/MemberAvatar'
import { card } from '@/components/shared/ui'
import type { Trip, TripExpense, TripMember } from '@/lib/data'
import { netBalances, summary } from '@/lib/money/balances'
import { toLocalDay } from '@/lib/money/eligibility'
import { formatMoney } from '@/lib/money/format'
import type { Transfer } from '@/lib/money/types'
import { BalanceChip } from './BalanceChip'

export function BalanceList({
  trip,
  members,
  expenses,
  meId,
  payments,
}: {
  trip: Trip
  members: TripMember[]
  expenses: TripExpense[]
  meId: string
  payments: Transfer[]
}) {
  const net = netBalances(members, expenses, payments)
  const perPerson = new Map(summary(members, expenses).perPerson.map((p) => [p.memberId, p]))

  return (
    <ul className={`${card} divide-y`}>
      {members.map((m) => {
        const joinedDay = dayNumber(toLocalDay(m.joinedAt), trip.startDate)
        return (
          <li key={m.id} className="flex items-center gap-3 p-3">
            <MemberAvatar name={m.name} color={m.color} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">
                {m.name}
                {m.id === meId && ' (you)'}
                {joinedDay > 1 && ` · joined Day ${joinedDay}`}
                {m.leftAt && ' · left'}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                Paid {formatMoney(perPerson.get(m.id)?.paid ?? 0, trip.currency)} · share{' '}
                {formatMoney(perPerson.get(m.id)?.consumed ?? 0, trip.currency)}
              </p>
            </div>
            <BalanceChip amount={net.get(m.id) ?? 0} currency={trip.currency} />
          </li>
        )
      })}
    </ul>
  )
}
