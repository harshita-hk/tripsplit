'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Plus, Receipt, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ActivityFeed } from '@/components/activity/ActivityFeed'
import { BalanceList } from '@/components/balance/BalanceList'
import { ExpenseRow } from '@/components/expense/ExpenseRow'
import { ExpenseSheet } from '@/components/expense/ExpenseSheet'
import { dayNumber, formatRange, todayLocal } from '@/components/shared/dates'
import { MODE_META } from '@/components/shared/meta'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/shared/states'
import { accentCta, card } from '@/components/shared/ui'
import { InviteCard, shareInvite } from '@/components/trip/InviteCard'
import { TripMenu } from '@/components/trip/TripMenu'
import { TripNameTrigger, TripSwitcher } from '@/components/trip/TripSwitcher'
import { useActivity, useExpenses, usePayments, useStops, useTrip } from '@/hooks/useTrip'
import { netBalances } from '@/lib/money/balances'
import { formatMoney } from '@/lib/money/format'
import { settle } from '@/lib/money/settlement'

export default function TripHome() {
  const tripId = String(useParams<{ tripId: string }>().tripId)
  const { trip, members, me } = useTrip(tripId)
  const expenses = useExpenses(tripId)
  const stops = useStops(tripId)
  const payments = usePayments(tripId)
  const activity = useActivity(tripId)
  const [adding, setAdding] = useState(false)
  if (!trip || !me) return null

  const list = expenses.data ?? []
  const paid = payments.data ?? []
  const net = netBalances(members, list, paid)
  const mine = net.get(me.id) ?? 0
  const toSettle = settle(net).length
  const total = list.reduce((sum, e) => sum + e.amount, 0)
  const days = dayNumber(trip.endDate, trip.startDate)
  const day = dayNumber(todayLocal(), trip.startDate)
  const when = day < 1 ? formatRange(trip.startDate, trip.endDate) : day > days ? 'Trip over' : `Day ${day} of ${days}`
  const today = todayLocal()
  const nextStop = stops.data?.find((s) => s.arriveAt && s.arriveAt.slice(0, 10) >= today)
  const recent = [...list].sort((a, b) => b.spentOn.localeCompare(a.spentOn)).slice(0, 3)
  const active = members.filter((m) => !m.leftAt).length
  const closed = trip.status === 'closed'

  return (
    <>
      <PageHeader
        title={
          <TripSwitcher tripId={tripId} triggerClassName="max-w-full min-w-0 items-center text-left">
            <TripNameTrigger name={trip.name} />
          </TripSwitcher>
        }
        subtitle={`${when} · ${active} traveller${active === 1 ? '' : 's'}${nextStop ? ` · next: ${nextStop.name}` : ''}`}
      >
        <Button
          variant="outline"
          size="icon-lg"
          className="rounded-md"
          aria-label="Share invite"
          onClick={() => shareInvite(trip)}
        >
          <Share2 />
        </Button>
        <TripMenu tripId={tripId} />
        {!closed && (
          <Button
            className="hidden h-9 rounded-md bg-accent font-bold text-accent-foreground hover:bg-accent/85 lg:inline-flex"
            onClick={() => setAdding(true)}
          >
            <Plus /> Add expense
          </Button>
        )}
      </PageHeader>

      {expenses.isPending || payments.isPending ? (
        <ListSkeleton />
      ) : expenses.isError || payments.isError ? (
        <ErrorState onRetry={() => Promise.all([expenses.refetch(), payments.refetch()])} />
      ) : (
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[3fr_2fr] lg:items-start">
          <div className="flex min-w-0 flex-col gap-5">
            <section className="rounded-xl bg-primary p-5 text-primary-foreground">
              <p className="text-sm font-semibold opacity-80">
                {mine > 0 ? 'You’re owed' : mine < 0 ? 'You owe' : 'You’re all square'}
              </p>
              <p className="text-4xl font-extrabold">{formatMoney(Math.abs(mine), trip.currency)}</p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="text-xs opacity-80">
                  Trip total {formatMoney(total, trip.currency)} · {list.length} expenses · {toSettle}{' '}
                  payment{toSettle === 1 ? '' : 's'} to settle
                </p>
                <Link
                  href={`/t/${tripId}/settle`}
                  className="shrink-0 rounded-full bg-accent px-3 py-1.5 text-xs font-bold text-accent-foreground"
                >
                  Settle up
                </Link>
              </div>
            </section>

            {/* in the page flow on mobile, so it never covers an amount the way a floating button did */}
            {!closed && (
              <Button className={`${accentCta} shrink-0 lg:hidden`} onClick={() => setAdding(true)}>
                <Plus /> Add expense
              </Button>
            )}

            <section>
              <h2 className="mb-2 font-extrabold">Balances</h2>
              <BalanceList trip={trip} members={members} expenses={list} meId={me.id} payments={paid} />
            </section>

            <section>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-extrabold">Recent expenses</h2>
                <Link href={`/t/${tripId}/expenses`} className="text-sm font-bold text-accent-text">
                  See all
                </Link>
              </div>
              {recent.length === 0 ? (
                <EmptyState Icon={Receipt} title="No expenses yet" text="Add the first one and balances appear here.">
                  {!closed && <Button onClick={() => setAdding(true)}>Add expense</Button>}
                </EmptyState>
              ) : (
                <ul className={`${card} divide-y`}>
                  {recent.map((e) => (
                    <li key={e.id}>
                      <ExpenseRow expense={e} members={members} trip={trip} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h2 className="mb-2 font-extrabold">Activity</h2>
              <ActivityFeed
                items={(activity.data ?? []).slice(0, 8)}
                members={members}
                currency={trip.currency}
                isLoading={activity.isPending}
                isError={activity.isError}
                onRetry={() => activity.refetch()}
              />
            </section>
          </div>

          <aside className="hidden min-w-0 flex-col gap-5 lg:flex">
            <section className={`${card} p-4`}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-extrabold">Route</h2>
                <Link href={`/t/${tripId}/route`} className="text-sm font-bold text-accent-text">
                  Edit route
                </Link>
              </div>
              <ol className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                {(stops.data ?? []).map((s) => {
                  const mode = s.modeFromPrev ? MODE_META[s.modeFromPrev] : null
                  return (
                    <li key={s.id} className="flex items-center gap-2">
                      {mode && (
                        <span className="flex items-center gap-1 rounded-full bg-accent-soft px-2 py-1 text-xs text-accent-soft-fg">
                          <mode.Icon className="size-3.5" /> {mode.label}
                        </span>
                      )}
                      {s.name}
                    </li>
                  )
                })}
              </ol>
            </section>
            <InviteCard trip={trip} />
          </aside>
        </div>
      )}

      {adding && (
        <ExpenseSheet trip={trip} members={members} me={me} expense={null} onClose={() => setAdding(false)} />
      )}
    </>
  )
}
