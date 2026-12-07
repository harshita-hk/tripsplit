'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MemberRow } from '@/components/people/MemberRow'
import { UpiField } from '@/components/people/UpiField'
import { BottomSheet } from '@/components/shared/BottomSheet'
import { todayLocal } from '@/components/shared/dates'
import { Field } from '@/components/shared/Field'
import { PageHeader } from '@/components/shared/PageHeader'
import { accentCta, card, cta, field } from '@/components/shared/ui'
import { InviteCard } from '@/components/trip/InviteCard'
import { useTrip } from '@/hooks/useTrip'
import { useTripMutation } from '@/hooks/useTripMutation'
import type { TripMember } from '@/lib/data'

const startOfDay = (day: string) => `${day}T00:00:00+05:30`

export default function PeoplePage() {
  const tripId = String(useParams<{ tripId: string }>().tripId)
  const { trip, members, me, isAdmin } = useTrip(tripId)
  const mutation = useTripMutation(tripId)
  const [leaving, setLeaving] = useState<TripMember | null>(null)
  const [addingGuest, setAddingGuest] = useState(false)
  const [name, setName] = useState('')
  const [day, setDay] = useState(todayLocal())
  if (!trip || !me) return null

  const openGuest = () => {
    setName('')
    setDay(todayLocal())
    setAddingGuest(true)
  }

  return (
    <>
      <PageHeader
        title="People"
        subtitle={`${members.length} member${members.length === 1 ? '' : 's'}${isAdmin ? ' · you are admin' : ''}`}
      />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[2fr_3fr] lg:items-start">
        <div className="flex flex-col gap-5">
          <InviteCard trip={trip} />
          {trip.currency === 'INR' && (
            <UpiField
              // remount when the saved value changes elsewhere
              key={me.upiVpa ?? ''}
              saved={me.upiVpa ?? ''}
              saving={mutation.isPending}
              onSave={(vpa) =>
                mutation.mutate((r) => r.setMyUpi(tripId, vpa), {
                  onSuccess: () => toast.success(vpa ? 'UPI ID saved' : 'UPI ID removed'),
                })
              }
            />
          )}
        </div>
        <section>
          <h2 className="mb-2 font-extrabold">Members</h2>
          <ul className={`${card} divide-y`}>
            {members.map((m) => (
              <MemberRow
                key={m.id}
                member={m}
                trip={trip}
                isMe={m.id === me.id}
                canManage={isAdmin}
                onToggleRole={() =>
                  mutation.mutate((r) => r.setMemberRole(m.id, m.role === 'admin' ? 'member' : 'admin'))
                }
                onMarkLeft={() => {
                  setDay(todayLocal())
                  setLeaving(m)
                }}
                onRejoin={() => mutation.mutate((r) => r.setMemberLeft(m.id, null))}
              />
            ))}
          </ul>
          {isAdmin && (
            <Button variant="outline" className={`${cta} mt-3`} onClick={openGuest}>
              <UserPlus /> Add someone without a phone
            </Button>
          )}
        </section>
      </div>

      {leaving && (
        <BottomSheet
          open
          onClose={() => setLeaving(null)}
          title={`${leaving.name} left the trip`}
          description="Expenses from this date on will not include them by default. Past shares stay."
        >
          <Field label="Left from">
            <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={field} />
          </Field>
          <Button
            className={accentCta}
            disabled={!day || mutation.isPending}
            onClick={() =>
              mutation.mutate((r) => r.setMemberLeft(leaving.id, startOfDay(day)), {
                onSuccess: () => setLeaving(null),
              })
            }
          >
            Mark as left
          </Button>
        </BottomSheet>
      )}

      {addingGuest && (
        <BottomSheet open onClose={() => setAddingGuest(false)} title="Add a guest">
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              mutation.mutate((r) => r.addGuest(tripId, name, startOfDay(day)), {
                onSuccess: () => setAddingGuest(false),
              })
            }}
          >
            <Field label="Name">
              <Input autoFocus required value={name} onChange={(e) => setName(e.target.value)} className={field} />
            </Field>
            <Field label="On the trip from">
              <Input type="date" required value={day} onChange={(e) => setDay(e.target.value)} className={field} />
            </Field>
            <Button type="submit" className={accentCta} disabled={!name.trim() || mutation.isPending}>
              Add guest
            </Button>
          </form>
        </BottomSheet>
      )}
    </>
  )
}
