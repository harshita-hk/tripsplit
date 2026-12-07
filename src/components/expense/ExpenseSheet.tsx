'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { BottomSheet } from '@/components/shared/BottomSheet'
import { dayLabel, todayLocal } from '@/components/shared/dates'
import { Field } from '@/components/shared/Field'
import { CATEGORY_META } from '@/components/shared/meta'
import { accentCta, field } from '@/components/shared/ui'
import { useTripMutation } from '@/hooks/useTripMutation'
import type { SplitType, Trip, TripExpense, TripMember } from '@/lib/data'
import { eligibleMembers } from '@/lib/money/eligibility'
import { formatMoney } from '@/lib/money/format'
import { equalSplit, validateExact } from '@/lib/money/split'
import { CATEGORIES, type Category } from '@/lib/money/types'
import { cn } from '@/lib/utils'
import { amountText, parseAmount } from './amount'
import { ExactInput, Remaining } from './ExactSplitEditor'
import { ParticipantPicker } from './ParticipantPicker'

type Props = {
  trip: Trip
  members: TripMember[]
  me: TripMember
  /** null = new expense */
  expense: TripExpense | null
  onClose: () => void
}

export function ExpenseSheet({ trip, members, me, expense, onClose }: Props) {
  return (
    <BottomSheet open onClose={onClose} title={expense ? 'Edit expense' : 'Add expense'}>
      <ExpenseForm trip={trip} members={members} me={me} expense={expense} onClose={onClose} />
    </BottomSheet>
  )
}

function ExpenseForm({ trip, members, me, expense, onClose }: Props) {
  const mutation = useTripMutation(trip.id)
  const isAdmin = me.role === 'admin'
  const [amountInput, setAmountInput] = useState(expense ? amountText(expense.amount) : '')
  const [title, setTitle] = useState(expense?.title ?? '')
  const [category, setCategory] = useState<Category>(expense?.category ?? 'food')
  const [day, setDay] = useState(expense?.spentOn ?? todayLocal())
  const [paidBy, setPaidBy] = useState(expense?.paidBy ?? me.id)
  const [splitType, setSplitType] = useState<SplitType>(expense?.splitType ?? 'equal')
  const [isFixed, setIsFixed] = useState(expense?.isFixed ?? false)
  // null = follow whoever is eligible on the chosen date
  const [picked, setPicked] = useState<Set<string> | null>(
    expense ? new Set(expense.shares.map((s) => s.memberId)) : null,
  )
  const [exact, setExact] = useState<Record<string, string>>(
    Object.fromEntries(expense?.shares.map((s) => [s.memberId, amountText(s.amount)]) ?? []),
  )

  const amount = parseAmount(amountInput) ?? 0
  const eligibleIds = new Set(eligibleMembers(members, day, isFixed).map((m) => m.id))
  const selected = picked ?? eligibleIds
  const ids = members.filter((m) => selected.has(m.id)).map((m) => m.id)

  const equalShares = ids.length ? equalSplit(amount, ids) : []
  const shares =
    splitType === 'equal'
      ? equalShares
      : ids.map((memberId) => ({ memberId, amount: parseAmount(exact[memberId] || '0') ?? -1 }))
  const check = validateExact(amount, shares)
  const diff = check.ok ? 0 : check.diff
  const canSave =
    amount > 0 && day !== '' && ids.length > 0 && check.ok && !mutation.isPending

  const closed = trip.status === 'closed'
  const each = equalShares.length ? formatMoney(equalShares[equalShares.length - 1].amount, trip.currency) : ''
  const uneven = equalShares.some((s) => s.amount !== equalShares[0].amount)

  function toggle(id: string) {
    const next = new Set(selected)
    if (!next.delete(id)) next.add(id)
    setPicked(next)
  }

  // the form was built from an older version (or the expense is gone): drop it so the latest data shows
  const closeIfStale = (error: unknown) => {
    const code = (error as { code?: string }).code
    if (code === 'conflict' || code === 'not_found') onClose()
  }

  function save(event: React.FormEvent) {
    event.preventDefault()
    if (!canSave) return
    mutation.mutate(
      (r) =>
        r.saveExpense(trip.id, {
          id: expense?.id ?? null,
          version: expense?.version ?? null,
          title: title.trim() || CATEGORY_META[category].label,
          amount,
          category,
          spentOn: day,
          paidBy,
          splitType,
          isFixed,
          shares,
        }),
      {
        onSuccess: () => {
          toast.success(expense ? 'Expense updated' : 'Expense added')
          onClose()
        },
        onError: closeIfStale,
      },
    )
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <div className="text-center">
        <label className="flex items-baseline justify-center gap-1">
          <span className="text-2xl font-bold text-muted-foreground">
            {formatMoney(0, trip.currency).replace(/[\d.,\s]/g, '')}
          </span>
          <input
            aria-label="Amount"
            autoFocus={!expense}
            inputMode="decimal"
            placeholder="0"
            value={amountInput}
            onChange={(e) => {
              const next = e.target.value
              if (next === '' || next === '.' || parseAmount(next) !== null) setAmountInput(next)
            }}
            style={{ width: `${Math.max(amountInput.length, 1) + 0.5}ch` }}
            className="bg-transparent text-5xl font-extrabold outline-none"
          />
        </label>
        <p className="text-sm text-muted-foreground">
          {splitType === 'equal' && amount > 0 && ids.length > 0
            ? `${uneven ? 'about ' : ''}${each} each · ${ids.length} ${ids.length === 1 ? 'person' : 'people'}`
            : 'Enter the amount'}
        </p>
      </div>

      <Field label="Title">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={CATEGORY_META[category].label} className={field} />
      </Field>

      <div role="radiogroup" aria-label="Category" className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => {
          const { label, Icon } = CATEGORY_META[c]
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                'flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold',
                category === c ? 'bg-primary text-primary-foreground' : 'bg-muted',
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={`Date · ${day ? dayLabel(day, trip.startDate) : ''}`}>
          <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={field} />
        </Field>
        <Field label="Paid by">
          <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)} className={field}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <label className="flex items-center gap-3 text-sm font-semibold">
        <Checkbox checked={isFixed} onCheckedChange={(v) => setIsFixed(v === true)} className="size-5 rounded-[5px] dark:bg-transparent" />
        Fixed / booked in advance
      </label>

      <div role="tablist" aria-label="Split type" className="grid grid-cols-2 rounded-lg bg-muted p-1">
        {(['equal', 'exact'] as const).map((type) => (
          <button
            key={type}
            type="button"
            role="tab"
            aria-selected={splitType === type}
            onClick={() => setSplitType(type)}
            className={cn(
              'h-10 rounded-md text-sm font-bold capitalize',
              splitType === type ? 'bg-card shadow-sm' : 'text-muted-foreground',
            )}
          >
            {type}
          </button>
        ))}
      </div>

      <div>
        <p className="mb-2 font-extrabold">Split between</p>
        <ParticipantPicker
          members={members}
          eligibleIds={eligibleIds}
          selected={selected}
          onToggle={toggle}
          isAdmin={isAdmin}
          day={day}
          startDate={trip.startDate}
          paidBy={paidBy}
          renderValue={(m) =>
            splitType === 'equal' ? (
              <span className="font-bold">
                {formatMoney(equalShares.find((s) => s.memberId === m.id)?.amount ?? 0, trip.currency)}
              </span>
            ) : (
              <ExactInput
                name={m.name}
                value={exact[m.id] ?? ''}
                onChange={(value) => setExact({ ...exact, [m.id]: value })}
              />
            )
          }
        />
        {ids.length === 0 && <p className="mt-2 text-sm font-semibold text-danger">Pick at least one person.</p>}
      </div>

      {splitType === 'exact' && <Remaining diff={diff} currency={trip.currency} />}

      {closed ? (
        <p className="text-center text-sm text-muted-foreground">This trip is closed, so expenses are read only.</p>
      ) : (
        <>
          <Button type="submit" disabled={!canSave} className={accentCta}>
            {mutation.isPending ? 'Saving…' : 'Save expense'}
          </Button>
          {expense && (
            <Button
              type="button"
              variant="destructive"
              className="h-11 rounded-lg font-bold"
              disabled={mutation.isPending}
              onClick={() => {
                if (!window.confirm(`Delete “${expense.title}”?`)) return
                mutation.mutate((r) => r.deleteExpense(expense.id, expense.version), {
                  onSuccess: onClose,
                  onError: closeIfStale,
                })
              }}
            >
              Delete expense
            </Button>
          )}
        </>
      )}
    </form>
  )
}
