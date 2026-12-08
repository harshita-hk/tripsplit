'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ChevronRight, HandCoins } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/shared/states'
import { accentCta, card } from '@/components/shared/ui'
import { DueRow, PaidRow } from '@/components/settle/PaymentRow'
import { settleView } from '@/components/settle/view'
import { PaidVsConsumed } from '@/components/summary/PaidVsConsumed'
import { useExpenses, usePayments, useTrip } from '@/hooks/useTrip'
import { useTripMutation } from '@/hooks/useTripMutation'
import { netBalances, summary } from '@/lib/money/balances'
import { formatMoney } from '@/lib/money/format'
import { settle } from '@/lib/money/settlement'
import type { Transfer } from '@/lib/money/types'

export default function SettlePage() {
  const tripId = String(useParams<{ tripId: string }>().tripId)
  const { trip, members, me, isAdmin } = useTrip(tripId)
  const expenses = useExpenses(tripId)
  const payments = usePayments(tripId)
  const mutation = useTripMutation(tripId)
  const [confirming, setConfirming] = useState<Transfer | null>(null)
  const [saving, setSaving] = useState<Transfer | null>(null)
  const [othersToggled, setOthersToggled] = useState<boolean | null>(null)
  const [explaining, setExplaining] = useState(false)
  if (!trip || !me) return null

  const list = expenses.data ?? []
  const paid = payments.data ?? []
  const transfers = settle(netBalances(members, list, paid))
  const { mine, others, settled, total } = settleView(transfers, paid, me.id)
  const totals = summary(members, list)
  const byId = new Map(members.map((m) => [m.id, m]))
  const hasMine = mine.due.length + mine.done.length > 0
  const othersCount = others.due.length + others.done.length
  const showOthers = othersToggled ?? !hasMine
  const row = { members: byId, meId: me.id, currency: trip.currency }
  // closes by itself if someone else records the same payment while the dialog is open
  const asking =
    confirming &&
    transfers.find((t) => t.from === confirming.from && t.to === confirming.to && t.amount === confirming.amount)

  const rows = ({ due, done }: typeof mine) => (
    <ul className={`${card} divide-y`}>
      {due.map((t) => (
        <DueRow
          key={`${t.from}-${t.to}`}
          {...row}
          transfer={t}
          tripName={trip.name}
          isAdmin={isAdmin}
          onMark={() => setConfirming(t)}
        />
      ))}
      {done.map((p) => (
        <PaidRow
          key={p.id}
          {...row}
          payment={p}
          canUndo={isAdmin || p.recordedBy === me.id}
          busy={mutation.isPending}
          onUndo={() => mutation.mutate((r) => r.undoPayment(p.id))}
        />
      ))}
    </ul>
  )

  return (
    <>
      <PageHeader title="Settle up" subtitle="Fewest payments to make everyone even." />

      {expenses.isPending || payments.isPending ? (
        <ListSkeleton />
      ) : expenses.isError || payments.isError ? (
        <ErrorState onRetry={() => Promise.all([expenses.refetch(), payments.refetch()])} />
      ) : total === 0 ? (
        <EmptyState
          Icon={HandCoins}
          title="Nothing to settle"
          text={
            list.length === 0
              ? 'Add expenses and the payments show up here.'
              : 'Everyone has paid exactly their share.'
          }
        >
          <Link href={`/t/${tripId}/expenses`} className="font-semibold text-accent-text">
            Go to expenses
          </Link>
        </EmptyState>
      ) : (
        <div className="flex w-full max-w-xl flex-col gap-5">
          <div>
            <p className="mb-1.5 text-sm font-bold">
              {settled} of {total} settled
            </p>
            <div
              role="progressbar"
              aria-label="Payments settled"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={settled}
              className="h-1.5 overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-success transition-[width]"
                style={{ width: `${(settled / total) * 100}%` }}
              />
            </div>
          </div>

          {transfers.length === 0 && (
            <section className="rounded-xl bg-success-soft p-5 text-center text-success-fg">
              <h2 className="text-xl font-extrabold">Everyone’s square 🎉</h2>
              <p className="text-sm">Total trip spend {formatMoney(totals.total, trip.currency)}</p>
            </section>
          )}

          {hasMine ? (
            <section>
              <h2 className="mb-2 font-extrabold">Your payments</h2>
              {rows(mine)}
            </section>
          ) : (
            <p className="text-sm text-muted-foreground">You have nothing to pay or receive.</p>
          )}

          {othersCount > 0 && (
            <section>
              <h2>
                <button
                  type="button"
                  aria-expanded={showOthers}
                  onClick={() => setOthersToggled(!showOthers)}
                  className="flex min-h-10 w-full items-center gap-1 text-left font-extrabold"
                >
                  <ChevronRight className={`size-4 transition-transform ${showOthers ? 'rotate-90' : ''}`} />
                  Other payments · {othersCount}
                </button>
              </h2>
              {showOthers && rows(others)}
            </section>
          )}

          <section>
            <button
              type="button"
              aria-expanded={explaining}
              onClick={() => setExplaining(!explaining)}
              className="flex min-h-10 items-center gap-1 text-sm font-bold text-accent-text"
            >
              How we worked this out
              <ChevronRight className={`size-4 transition-transform ${explaining ? 'rotate-90' : ''}`} />
            </button>
            {explaining && (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">
                  We compare what each person paid with their share, then match who owes the most with who is owed
                  the most, so there are as few payments as possible.
                </p>
                <PaidVsConsumed members={members} perPerson={totals.perPerson} currency={trip.currency} />
              </div>
            )}
          </section>
        </div>
      )}

      <Dialog open={!!asking} onOpenChange={(open) => !open && setConfirming(null)}>
        <DialogContent className="max-w-xs">
          {asking && (
            <>
              <DialogTitle className="pr-6 text-lg leading-snug font-extrabold">
                Mark {formatMoney(asking.amount, trip.currency)} from {byId.get(asking.from)?.name} to{' '}
                {byId.get(asking.to)?.name} as paid?
              </DialogTitle>
              <DialogDescription>Everyone on the trip sees it. You can undo it.</DialogDescription>
              <Button
                className={accentCta}
                disabled={mutation.isPending}
                onClick={() => {
                  const marked = confirming
                  setSaving(marked)
                  mutation.mutate((r) => r.recordPayment(tripId, asking), {
                    // the row can disappear first and another dialog be open by now: close only this one
                    onSuccess: () => setConfirming((current) => (current === marked ? null : current)),
                  })
                }}
              >
                {mutation.isPending && saving === confirming ? 'Saving…' : 'Mark as paid'}
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
