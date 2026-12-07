'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ChartPie, Lock, LockOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { dayNumber, formatDay } from '@/components/shared/dates'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/shared/states'
import { accentCta, cta } from '@/components/shared/ui'
import { CategoryChart } from '@/components/summary/CategoryChart'
import { DailyChart } from '@/components/summary/DailyChart'
import { PaidVsConsumed } from '@/components/summary/PaidVsConsumed'
import { SettlementList } from '@/components/summary/SettlementList'
import { StatTiles } from '@/components/summary/StatTiles'
import { useExpenses, usePayments, useTrip } from '@/hooks/useTrip'
import { useTripMutation } from '@/hooks/useTripMutation'
import { netBalances, summary } from '@/lib/money/balances'
import { toLocalDay } from '@/lib/money/eligibility'
import { formatMoney } from '@/lib/money/format'
import { settle } from '@/lib/money/settlement'
import { equalSplit } from '@/lib/money/split'

export default function SummaryPage() {
  const tripId = String(useParams<{ tripId: string }>().tripId)
  const { trip, members, isAdmin } = useTrip(tripId)
  const expenses = useExpenses(tripId)
  const payments = usePayments(tripId)
  const mutation = useTripMutation(tripId)
  const [confirming, setConfirming] = useState(false)
  if (!trip) return null

  const list = expenses.data ?? []
  const paid = payments.data ?? []
  const totals = summary(members, list)
  const money = (v: number) => formatMoney(v, trip.currency)
  const average = members.length ? equalSplit(totals.total, members.map((m) => m.id))[0].amount : 0
  const closed = trip.status === 'closed'

  return (
    <>
      <PageHeader
        title="Summary"
        subtitle={
          <span
            className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
              closed ? 'bg-success-soft text-success-fg' : 'bg-accent-soft text-accent-soft-fg'
            }`}
          >
            {closed ? <Lock className="size-3" /> : <LockOpen className="size-3" />}
            {closed
              ? `Trip closed${trip.closedAt ? ` · ${formatDay(toLocalDay(trip.closedAt))}` : ''}`
              : 'Live preview'}
          </span>
        }
      />

      {expenses.isPending || payments.isPending ? (
        <ListSkeleton />
      ) : expenses.isError || payments.isError ? (
        <ErrorState onRetry={() => Promise.all([expenses.refetch(), payments.refetch()])} />
      ) : list.length === 0 ? (
        <EmptyState Icon={ChartPie} title="Nothing to summarise yet" text="Add expenses to see the breakdown.">
          <Link href={`/t/${tripId}/expenses`} className="font-semibold text-accent-text">
            Go to expenses
          </Link>
        </EmptyState>
      ) : (
        <>
          <StatTiles
            tiles={[
              { label: 'Total spent', value: money(totals.total) },
              { label: 'Avg / person', value: money(average) },
              { label: 'Expenses', value: String(list.length) },
              { label: 'Days', value: String(dayNumber(trip.endDate, trip.startDate)) },
            ]}
          />
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
            <CategoryChart byCategory={totals.byCategory} total={totals.total} currency={trip.currency} />
            <DailyChart byDay={totals.byDay} startDate={trip.startDate} currency={trip.currency} />
            <PaidVsConsumed members={members} perPerson={totals.perPerson} currency={trip.currency} />
            <SettlementList
              transfers={settle(netBalances(members, list, paid))}
              members={members}
              currency={trip.currency}
              tripName={trip.name}
              payments={paid}
              // the mutation already toasts failures
              onMarkPaid={(t) => mutation.mutateAsync((r) => r.recordPayment(tripId, t)).catch(() => {})}
            />
          </div>
        </>
      )}

      {isAdmin &&
        (closed ? (
          <Button
            variant="outline"
            className={cta}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate((r) => r.reopenTrip(tripId))}
          >
            <LockOpen /> Reopen trip
          </Button>
        ) : (
          <Button className={cta} onClick={() => setConfirming(true)}>
            <Lock /> Close trip
          </Button>
        ))}

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="max-w-xs">
          <DialogTitle className="text-lg font-extrabold">Close this trip?</DialogTitle>
          <DialogDescription>
            Expenses and the route become read only and this summary is final. You can reopen it later.
          </DialogDescription>
          <Button
            className={accentCta}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate((r) => r.closeTrip(tripId), { onSuccess: () => setConfirming(false) })}
          >
            Close trip
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
