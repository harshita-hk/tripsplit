'use client'

import { Checkbox } from '@/components/ui/checkbox'
import { dayNumber } from '@/components/shared/dates'
import { MemberAvatar } from '@/components/shared/MemberAvatar'
import type { TripMember } from '@/lib/data'
import { toLocalDay } from '@/lib/money/eligibility'
import { cn } from '@/lib/utils'

export function absenceNote(member: TripMember, day: string, startDate: string): string {
  const joined = toLocalDay(member.joinedAt)
  if (joined > day) return `joined Day ${dayNumber(joined, startDate)}`
  const left = member.leftAt ? toLocalDay(member.leftAt) : null
  return left ? `left Day ${dayNumber(left, startDate)}` : ''
}

export function ParticipantPicker({
  members,
  eligibleIds,
  selected,
  onToggle,
  isAdmin,
  day,
  startDate,
  paidBy,
  renderValue,
}: {
  members: TripMember[]
  eligibleIds: Set<string>
  selected: Set<string>
  onToggle: (id: string) => void
  isAdmin: boolean
  day: string
  startDate: string
  paidBy: string
  /** share preview or amount input shown beside each person */
  renderValue: (member: TripMember) => React.ReactNode
}) {
  return (
    <ul className="flex flex-col gap-1">
      {members.map((m) => {
        const eligible = eligibleIds.has(m.id)
        const locked = !eligible && !isAdmin && !selected.has(m.id)
        const checked = selected.has(m.id)
        return (
          <li
            key={m.id}
            className={cn('flex items-center gap-3 rounded-lg px-2 py-1.5', !eligible && 'bg-muted')}
          >
            <MemberAvatar name={m.name} color={m.color} className={cn('size-9', !eligible && 'opacity-50')} />
            <span className="min-w-0 flex-1">
              <span className={cn('block truncate font-semibold', !eligible && 'text-muted-foreground')}>
                {m.name}
                {m.id === paidBy && ' (paid)'}
              </span>
              {!eligible && (
                <span className="block text-xs font-semibold text-accent-text">
                  {absenceNote(m, day, startDate)}
                  {!checked && (isAdmin ? ' — you can include them' : ' — admin can include')}
                </span>
              )}
            </span>
            {checked && renderValue(m)}
            <Checkbox
              aria-label={`Include ${m.name}`}
              checked={checked}
              disabled={locked}
              onCheckedChange={() => onToggle(m.id)}
              className="size-6 rounded-[6px] dark:bg-transparent"
            />
          </li>
        )
      })}
    </ul>
  )
}
