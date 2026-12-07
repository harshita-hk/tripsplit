'use client'

import {
  History,
  LockKeyhole,
  MapPin,
  Receipt,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { MemberAvatar } from '@/components/shared/MemberAvatar'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/shared/states'
import type { TripMember } from '@/lib/data'
import { describeActivity, relativeTime, type ActivityItem } from './describe'

const ICONS: Record<string, LucideIcon> = {
  expense: Receipt,
  stop: MapPin,
  member: Users,
  guest: Users,
  role: Users,
  trip: LockKeyhole,
  payment: Wallet,
}

export function ActivityFeed({
  items,
  members,
  currency,
  isLoading = false,
  isError = false,
  onRetry = () => {},
}: {
  items: ActivityItem[]
  members: TripMember[]
  currency: string
  isLoading?: boolean
  isError?: boolean
  onRetry?: () => void
}) {
  if (isLoading) return <ListSkeleton rows={3} />
  if (isError) return <ErrorState onRetry={onRetry} />
  if (items.length === 0)
    return <EmptyState Icon={History} title="No activity yet" text="Changes to the trip show up here." />

  const byId = new Map(members.map((m) => [m.id, m]))
  const nameOf = (id: string) => byId.get(id)?.name ?? 'someone'

  return (
    <ul className="divide-y rounded-lg border bg-card">
      {items.map((item, i) => {
        const actor = item.actor ? byId.get(item.actor) : undefined
        // an unresolved member id must not be shown as a name
        const given = item.actor && !/^[0-9a-f-]{36}$/i.test(item.actor) ? item.actor : 'Someone'
        const name = actor?.name ?? given
        const Icon = ICONS[item.kind.split('_')[0]] ?? History
        return (
          <li key={item.id ?? `${item.at}-${i}`} className="flex items-center gap-3 p-3">
            <MemberAvatar name={name} color={actor?.color ?? 1} className="size-9" />
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <span className="font-bold">{name}</span> {describeActivity(item, nameOf, currency)}
              </p>
              <time dateTime={item.at} className="text-xs text-muted-foreground">
                {relativeTime(item.at)}
              </time>
            </div>
            <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </li>
        )
      })}
    </ul>
  )
}
