'use client'

import { Ellipsis } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { dayLabel, dayNumber, formatDay } from '@/components/shared/dates'
import { MemberAvatar } from '@/components/shared/MemberAvatar'
import type { Trip, TripMember } from '@/lib/data'
import { toLocalDay } from '@/lib/money/eligibility'
import { cn } from '@/lib/utils'

function Pill({ tone, children }: { tone: 'accent' | 'muted' | 'success' | 'danger'; children: React.ReactNode }) {
  const tones = {
    accent: 'bg-accent-soft text-accent-soft-fg',
    muted: 'bg-muted text-muted-foreground',
    success: 'bg-success-soft text-success-fg',
    danger: 'bg-danger-soft text-danger',
  }
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase', tones[tone])}>
      {children}
    </span>
  )
}

export function MemberRow({
  member,
  trip,
  isMe,
  canManage,
  onToggleRole,
  onMarkLeft,
  onRejoin,
}: {
  member: TripMember
  trip: Trip
  isMe: boolean
  canManage: boolean
  onToggleRole: () => void
  onMarkLeft: () => void
  onRejoin: () => void
}) {
  const joined = toLocalDay(member.joinedAt)
  const left = member.leftAt ? toLocalDay(member.leftAt) : null
  const describe = (day: string) => `${formatDay(day)} (${dayLabel(day, trip.startDate)})`

  return (
    <li className="flex items-center gap-3 p-3">
      <MemberAvatar name={member.name} color={member.color} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 font-bold">
          {member.name}
          {isMe && ' (you)'}
          <Pill tone={member.role === 'admin' ? 'accent' : 'muted'}>{member.role}</Pill>
          {left ? (
            <Pill tone="danger">Left</Pill>
          ) : (
            dayNumber(joined, trip.startDate) > 1 && (
              <Pill tone="success">Joined {dayLabel(joined, trip.startDate)}</Pill>
            )
          )}
          {!member.userId && <Pill tone="muted">Guest</Pill>}
        </p>
        <p className="text-xs text-muted-foreground">
          {describe(joined)} → {left ? `left ${describe(left)}` : 'still on trip'}
        </p>
      </div>
      {canManage && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-lg" aria-label={`Manage ${member.name}`} />}
          >
            <Ellipsis />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={onToggleRole}>
              {member.role === 'admin' ? 'Make member' : 'Make admin'}
            </DropdownMenuItem>
            {left ? (
              <DropdownMenuItem onClick={onRejoin}>Mark back on trip</DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={onMarkLeft}>Mark as left…</DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  )
}
