import { ArrowRight, CircleCheck } from 'lucide-react'
import { MemberAvatar } from '@/components/shared/MemberAvatar'
import { card } from '@/components/shared/ui'
import type { Payment, TripMember } from '@/lib/data'
import { formatMoney } from '@/lib/money/format'
import type { Transfer } from '@/lib/money/types'
import { MarkPaidButton } from './MarkPaidButton'

export function SettlementList({
  transfers,
  members,
  currency,
  tripName,
  payments,
  onMarkPaid,
}: {
  transfers: Transfer[]
  members: TripMember[]
  currency: string
  tripName: string
  /** already marked as paid; shown for the record */
  payments: Payment[]
  onMarkPaid: (transfer: Transfer) => unknown
}) {
  const byId = new Map(members.map((m) => [m.id, m]))
  return (
    <section className={`${card} p-4`}>
      <h2 className="font-extrabold">
        Settle up · {transfers.length} payment{transfers.length === 1 ? '' : 's'}
      </h2>
      {transfers.length === 0 ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-success">
          <CircleCheck className="size-4" /> Everyone is square.
        </p>
      ) : (
        <ul className="mt-2 divide-y">
          {transfers.map((t) => {
            const from = byId.get(t.from)
            const to = byId.get(t.to)
            if (!from || !to) return null
            return (
              <li key={`${t.from}-${t.to}`} className="flex flex-col gap-2 py-3">
                <div className="flex items-center gap-2">
                  <MemberAvatar name={from.name} color={from.color} className="size-8" />
                  <ArrowRight className="size-4 text-muted-foreground" />
                  <MemberAvatar name={to.name} color={to.color} className="size-8" />
                  <span className="min-w-0 flex-1 font-semibold">
                    {from.name} pays {to.name}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-accent-text">{formatMoney(t.amount, currency)}</span>
                  <MarkPaidButton
                    transfer={t}
                    payeeName={to.name}
                    payeeVpa={to.upiVpa}
                    note={tripName}
                    currency={currency}
                    onMarkPaid={onMarkPaid}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {payments.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5 border-t pt-3" aria-label="Recorded payments">
          {payments.map((p) => (
            <li key={p.id} className="flex items-center gap-2 text-sm text-muted-foreground">
              <CircleCheck className="size-4 shrink-0 text-success" />
              <span className="min-w-0 flex-1">
                {byId.get(p.from)?.name} paid {byId.get(p.to)?.name}
              </span>
              <span className="font-bold">{formatMoney(p.amount, currency)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
