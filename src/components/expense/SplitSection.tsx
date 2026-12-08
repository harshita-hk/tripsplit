import type { SplitType, Trip, TripMember } from '@/lib/data'
import { formatMoney } from '@/lib/money/format'
import type { equalSplit } from '@/lib/money/split'
import { cn } from '@/lib/utils'
import { ExactInput, Remaining } from './ExactSplitEditor'
import { ParticipantPicker } from './ParticipantPicker'

/** Equal or exact, who takes part and what each of them owes. */
export function SplitSection({
  trip,
  members,
  isAdmin,
  day,
  paidBy,
  splitType,
  onSplitType,
  eligibleIds,
  selected,
  onToggle,
  equalShares,
  exact,
  onExact,
  diff,
}: {
  trip: Trip
  members: TripMember[]
  isAdmin: boolean
  day: string
  paidBy: string
  splitType: SplitType
  onSplitType: (type: SplitType) => void
  eligibleIds: Set<string>
  selected: Set<string>
  onToggle: (memberId: string) => void
  equalShares: ReturnType<typeof equalSplit>
  /** typed amounts by member id, used by the exact split */
  exact: Record<string, string>
  onExact: (exact: Record<string, string>) => void
  /** what is left to assign in an exact split */
  diff: number
}) {
  return (
    <>
      <div role="tablist" aria-label="Split type" className="grid grid-cols-2 rounded-lg bg-muted p-1">
        {(['equal', 'exact'] as const).map((type) => (
          <button
            key={type}
            type="button"
            role="tab"
            aria-selected={splitType === type}
            onClick={() => onSplitType(type)}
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
          onToggle={onToggle}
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
              <ExactInput name={m.name} value={exact[m.id] ?? ''} onChange={(value) => onExact({ ...exact, [m.id]: value })} />
            )
          }
        />
        {!members.some((m) => selected.has(m.id)) && (
          <p className="mt-2 text-sm font-semibold text-danger">Pick at least one person.</p>
        )}
      </div>

      {splitType === 'exact' && <Remaining diff={diff} currency={trip.currency} />}
    </>
  )
}
