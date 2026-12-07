'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { Plus, Receipt } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ExpenseRow } from '@/components/expense/ExpenseRow'
import { ExportCsvButton } from '@/components/expense/ExportCsvButton'
import { ExpenseSheet } from '@/components/expense/ExpenseSheet'
import { dayLabel, formatDay } from '@/components/shared/dates'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/shared/states'
import { card } from '@/components/shared/ui'
import { useExpenses, useTrip } from '@/hooks/useTrip'
import type { TripExpense } from '@/lib/data'
import { summary } from '@/lib/money/balances'
import { formatMoney } from '@/lib/money/format'

export default function ExpensesPage() {
  const tripId = String(useParams<{ tripId: string }>().tripId)
  const { trip, members, me } = useTrip(tripId)
  const expenses = useExpenses(tripId)
  // undefined = closed, null = new expense
  const [editing, setEditing] = useState<TripExpense | null | undefined>(undefined)
  if (!trip || !me) return null

  const list = expenses.data ?? []
  const { total, byDay } = summary(members, list)
  const closed = trip.status === 'closed'

  return (
    <>
      <PageHeader title="Expenses" subtitle={`${list.length} entries · ${formatMoney(total, trip.currency)}`}>
        <ExportCsvButton expenses={list} members={members} currency={trip.currency} tripName={trip.name} />
        {!closed && (
          <Button
            className="h-9 rounded-md bg-accent font-bold text-accent-foreground hover:bg-accent/85"
            onClick={() => setEditing(null)}
          >
            <Plus /> Add
          </Button>
        )}
      </PageHeader>

      {expenses.isPending ? (
        <ListSkeleton />
      ) : expenses.isError ? (
        <ErrorState onRetry={() => expenses.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState Icon={Receipt} title="No expenses yet" text="Log the first spend — it takes a few seconds.">
          {!closed && <Button onClick={() => setEditing(null)}>Add expense</Button>}
        </EmptyState>
      ) : (
        [...byDay].reverse().map(({ day, amount }) => (
          <section key={day}>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="font-extrabold">
                {dayLabel(day, trip.startDate)} <span className="text-muted-foreground">· {formatDay(day)}</span>
              </h2>
              <span className="text-sm font-bold text-muted-foreground">{formatMoney(amount, trip.currency)}</span>
            </div>
            <ul className={`${card} divide-y`}>
              {list
                .filter((e) => e.spentOn === day)
                .map((e) => (
                  <li key={e.id}>
                    <ExpenseRow expense={e} members={members} trip={trip} onClick={() => setEditing(e)} />
                  </li>
                ))}
            </ul>
          </section>
        ))
      )}

      {editing !== undefined && (
        <ExpenseSheet
          trip={trip}
          members={members}
          me={me}
          expense={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  )
}
