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
import type { Category } from '@/lib/money/types'
import { amountText, parseAmount } from './amount'
import { CategoryPicker } from './CategoryPicker'
import { SplitSection } from './SplitSection'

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

      <CategoryPicker value={category} onChange={setCategory} />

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

      <SplitSection
        trip={trip}
        members={members}
        isAdmin={isAdmin}
        day={day}
        paidBy={paidBy}
        splitType={splitType}
        onSplitType={setSplitType}
        eligibleIds={eligibleIds}
        selected={selected}
        onToggle={toggle}
        equalShares={equalShares}
        exact={exact}
        onExact={setExact}
        diff={diff}
      />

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
