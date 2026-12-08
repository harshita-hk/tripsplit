'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Info, Link2, SearchX } from 'lucide-react'
import { toast } from 'sonner'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { dayNumber, formatDay, formatRange, todayLocal } from '@/components/shared/dates'
import { Field } from '@/components/shared/Field'
import { MemberAvatar } from '@/components/shared/MemberAvatar'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/shared/states'
import { accentCta, cta, field } from '@/components/shared/ui'
import { useJoinPreview } from '@/hooks/useTrip'
import { repo } from '@/lib/data'

export default function JoinPage() {
  const code = String(useParams<{ code: string }>().code).toUpperCase()
  const router = useRouter()
  const client = useQueryClient()
  const preview = useJoinPreview(code)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  async function join(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      await repo.ensureUser()
      const tripId = await repo.joinTrip(code, name)
      client.clear()
      router.push(`/t/${tripId}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not join.')
      setBusy(false)
    }
  }

  const trip = preview.data
  const today = todayLocal()
  const day = trip ? dayNumber(today, trip.startDate) : 0

  return (
    <main id="main" tabIndex={-1} className="outline-none mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 py-6">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm font-semibold">
          <Link2 className="size-4" /> /join/{code}
        </span>
        <ThemeToggle />
      </div>

      {preview.isPending ? (
        <ListSkeleton rows={3} />
      ) : preview.isError ? (
        <ErrorState onRetry={() => preview.refetch()} />
      ) : !trip ? (
        <EmptyState Icon={SearchX} title="No trip has this code" text="Check the link with whoever invited you.">
          <Link href="/" className="font-semibold text-accent-text">
            Go to the start page
          </Link>
        </EmptyState>
      ) : (
        <>
          <section className="rounded-xl bg-primary p-5 text-primary-foreground">
            <p className="text-xs font-bold tracking-wide uppercase opacity-80">
              {trip.inviter} invited you to
            </p>
            <h1 className="mt-1 text-3xl font-extrabold">{trip.name}</h1>
            <p className="mt-2 text-sm opacity-90">{trip.route.join(' → ')}</p>
            <div className="mt-4 flex items-center gap-2">
              {trip.memberNames.slice(0, 4).map((n, i) => (
                <MemberAvatar key={n + i} name={n} color={i + 1} className="size-9" />
              ))}
              <span className="text-xs opacity-80">
                {trip.memberNames.length} traveller{trip.memberNames.length === 1 ? '' : 's'} ·{' '}
                {formatRange(trip.startDate, trip.endDate)}
              </span>
            </div>
          </section>

          {trip.alreadyMember ? (
            <div className="mt-auto flex flex-col gap-3">
              <p className="text-center text-sm text-muted-foreground">You are already on this trip.</p>
              <Button className={accentCta} onClick={() => router.push(`/t/${trip.tripId}`)}>
                Open {trip.name}
              </Button>
            </div>
          ) : (
            <form onSubmit={join} className="flex flex-1 flex-col gap-4">
              <Field label="Your name">
                <Input value={name} onChange={(e) => setName(e.target.value)} required className={field} />
              </Field>
              {day > 1 && (
                <p className="flex gap-2 rounded-lg bg-accent-soft p-4 text-sm text-accent-soft-fg">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  You&apos;re joining on Day {day} ({formatDay(today)}). Expenses before today won&apos;t
                  include you unless the admin adds you.
                </p>
              )}
              <div className="mt-auto flex flex-col gap-2">
                <Button type="submit" disabled={busy || !name.trim()} className={accentCta}>
                  {busy ? 'Joining…' : `Join ${trip.name}`}
                </Button>
                <Button type="button" variant="ghost" className={cta} onClick={() => router.push('/')}>
                  Not now
                </Button>
              </div>
            </form>
          )}
        </>
      )}
    </main>
  )
}
