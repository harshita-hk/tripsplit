import { ArrowRight, CircleCheck } from 'lucide-react'
import { MemberAvatar } from '@/components/shared/MemberAvatar'
import { card } from '@/components/shared/ui'
import type { TripMember } from '@/lib/data'
import { formatMoney } from '@/lib/money/format'
import type { Transfer } from '@/lib/money/types'

export function SettlementList({
  transfers,
  members,
  currency,
}: {
  transfers: Transfer[]
  members: TripMember[]
  currency: string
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
              <li key={`${t.from}-${t.to}`} className="flex items-center gap-2 py-3">
                <MemberAvatar name={from.name} color={from.color} className="size-8" />
                <ArrowRight className="size-4 text-muted-foreground" />
                <MemberAvatar name={to.name} color={to.color} className="size-8" />
                <span className="min-w-0 flex-1 font-semibold">
                  {from.name} pays {to.name}
                </span>
                <span className="font-extrabold text-accent-text">{formatMoney(t.amount, currency)}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
