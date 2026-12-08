'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ChartPie, HandCoins } from 'lucide-react'
import { dayNumber } from '@/components/shared/dates'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/shared/states'
import { card } from '@/components/shared/ui'
import { CategoryChart } from '@/components/summary/CategoryChart'
import { DailyChart } from '@/components/summary/DailyChart'
import { PaidVsConsumed } from '@/components/summary/PaidVsConsumed'
import { StatTiles } from '@/components/summary/StatTiles'
import { TripMenu } from '@/components/trip/TripMenu'
import { useExpenses, usePayments, useTrip } from '@/hooks/useTrip'
import { netBalances, summary } from '@/lib/money/balances'
import { formatMoney } from '@/lib/money/format'
import { settle } from '@/lib/money/settlement'
import { equalSplit } from '@/lib/money/split'

export default function SummaryPage() {
  const tripId = String(useParams<{ tripId: string }>().tripId)
  const { trip, members } = useTrip(tripId)
  const expenses = useExpenses(tripId)
  const payments = usePayments(tripId)
  if (!trip) return null

  const list = expenses.data ?? []
  const paid = payments.data ?? []
  const totals = summary(members, list)
  const money = (v: number) => formatMoney(v, trip.currency)
  const average = members.length ? equalSplit(totals.total, members.map((m) => m.id))[0].amount : 0
  const closed = trip.status === 'closed'
  const left = settle(netBalances(members, list, paid)).length

  return (
    <>
      <PageHeader title="Summary" subtitle={closed ? 'Trip closed' : 'Trip open — numbers update as expenses are added'}>
        <TripMenu tripId={tripId} />
      </PageHeader>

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
          <Link href={`/t/${tripId}/settle`} className={`${card} flex items-center justify-between gap-3 p-4`}>
            <span>
              <span className="block font-extrabold">Settle up →</span>
              <span className="text-sm text-muted-foreground">
                {left === 0 ? 'No payments left' : `${left} payment${left === 1 ? '' : 's'} left`}
              </span>
            </span>
            <HandCoins className="size-6 shrink-0 text-accent-text" aria-hidden />
          </Link>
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
          </div>
        </>
      )}
    </>
  )
}
