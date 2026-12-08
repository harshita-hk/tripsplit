'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChartPie, ChevronsUpDown, HandCoins, House, MapPinned, Receipt, Route, Users } from 'lucide-react'
import { MemberAvatar } from '@/components/shared/MemberAvatar'
import { TripSwitcher } from '@/components/trip/TripSwitcher'
import type { TripMember } from '@/lib/data'
import { cn } from '@/lib/utils'

const TABS = [
  { path: '', label: 'Home', Icon: House },
  { path: '/route', label: 'Route', Icon: Route },
  { path: '/expenses', label: 'Expenses', Icon: Receipt },
  { path: '/people', label: 'People', Icon: Users },
  { path: '/summary', label: 'Summary', Icon: ChartPie },
]

/** Side navigation only: on phones Home and Summary link to it. */
const SIDE_TABS = [...TABS.slice(0, -1), { path: '/settle', label: 'Settle up', Icon: HandCoins }, ...TABS.slice(-1)]

/** Bottom pill tabs on phones, side navigation from `lg` up. */
export function TripNav({ tripId, tripName, me }: { tripId: string; tripName: string; me: TripMember }) {
  const pathname = usePathname()
  const base = `/t/${tripId}`
  const toItems = (tabs: typeof TABS) =>
    tabs.map((t) => ({ ...t, href: base + t.path, active: pathname === base + t.path }))

  return (
    <>
      <nav
        aria-label="Trip sections"
        className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        <ul className="mx-auto flex max-w-md justify-between rounded-full border bg-card p-1 shadow-lg">
          {toItems(TABS).map(({ href, label, Icon, active }) => (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-13 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase',
                  active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
                )}
              >
                <Icon className="size-4.5" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 border-r bg-sidebar p-4 lg:flex">
        <Link href="/" className="mb-5 flex items-center gap-2 px-2">
          <span className="flex size-9 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <MapPinned className="size-5" />
          </span>
          <span className="text-lg font-extrabold">TripSplit</span>
        </Link>
        {toItems(SIDE_TABS).map(({ href, label, Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-11 items-center gap-3 rounded-md px-3 font-semibold',
              active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted',
            )}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
        <TripSwitcher
          tripId={tripId}
          sheet={false}
          popoverSide="top"
          triggerClassName="mt-auto w-full items-center gap-3 rounded-lg bg-muted p-3 text-left hover:bg-muted/70"
        >
          <MemberAvatar name={me.name} color={me.color} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold">{me.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {me.role === 'admin' ? 'Admin' : 'Member'} · {tripName}
            </span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </TripSwitcher>
      </aside>
    </>
  )
}
