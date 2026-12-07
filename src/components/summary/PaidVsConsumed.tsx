import { card } from '@/components/shared/ui'
import type { TripMember } from '@/lib/data'
import { formatMoney } from '@/lib/money/format'

export function PaidVsConsumed({
  members,
  perPerson,
  currency,
}: {
  members: TripMember[]
  perPerson: { memberId: string; paid: number; consumed: number }[]
  currency: string
}) {
  const max = Math.max(1, ...perPerson.flatMap((p) => [p.paid, p.consumed]))
  const width = (v: number) => ({ width: `${(v / max) * 100}%` })
  return (
    <section className={`${card} p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-extrabold">Paid vs consumed</h2>
        <p className="flex items-center gap-3 text-xs font-semibold text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-accent" /> Paid
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-primary" /> Share
          </span>
        </p>
      </div>
      <ul className="mt-3 flex flex-col gap-3">
        {perPerson.map((p) => (
          <li key={p.memberId} className="grid grid-cols-[4.5rem_1fr] items-center gap-2">
            <span className="truncate text-sm font-bold">{members.find((m) => m.id === p.memberId)?.name}</span>
            <div>
              <div className="h-2 rounded-full bg-accent" style={width(p.paid)} />
              <div className="mt-1 h-2 rounded-full bg-primary" style={width(p.consumed)} />
              <p className="mt-0.5 text-right text-xs text-muted-foreground">
                {formatMoney(p.paid, currency)} / {formatMoney(p.consumed, currency)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
