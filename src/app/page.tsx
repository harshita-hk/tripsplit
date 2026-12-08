'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MapPinned } from 'lucide-react'
import { toast } from 'sonner'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/shared/Field'
import { MyTrips } from '@/components/trip/MyTrips'
import { accentCta, card, cta, field } from '@/components/shared/ui'
import { repo } from '@/lib/data'

const NAME_KEY = 'tripsplit.name'

const savedName = () => {
  try {
    return localStorage.getItem(NAME_KEY) ?? ''
  } catch {
    return ''
  }
}

export default function Landing() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [start, setStart] = useState('')
  const [code, setCode] = useState('')
  const [showCode, setShowCode] = useState(false)

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const get = (key: string) => String(data.get(key) ?? '').trim()
    // an empty name box falls back to the one used last time
    const displayName = get('displayName') || savedName()
    setBusy(true)
    try {
      await repo.ensureUser()
      const id = await repo.createTrip({
        name: get('name'),
        origin: get('origin'),
        destination: get('destination'),
        startDate: get('startDate'),
        endDate: get('endDate'),
        currency: get('currency'),
        displayName,
      })
      try {
        localStorage.setItem(NAME_KEY, displayName)
      } catch {
        // remembering the name is optional
      }
      router.push(`/t/${id}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not create the trip.')
      setBusy(false)
    }
  }

  async function openDemo() {
    setBusy(true)
    try {
      await repo.ensureUser()
      router.push(`/t/${await repo.startDemo('Aman')}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not open the demo.')
      setBusy(false)
    }
  }

  return (
    <main id="main" tabIndex={-1} className="outline-none mx-auto flex w-full max-w-md flex-col gap-5 px-5 py-6 lg:max-w-5xl lg:py-12">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex size-10 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <MapPinned className="size-5" />
          </span>
          <span className="text-xl font-extrabold">TripSplit</span>
        </div>
        <ThemeToggle />
      </div>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-12">
        <div className="min-w-0">
          <h1 className="text-4xl leading-tight font-extrabold text-primary lg:text-5xl">
            Plan together.
            <br />
            Split fairly.
          </h1>
          <p className="mt-2 text-muted-foreground">
            Multi-stop routes, late joiners and the fewest settle-up payments — all in one shared link.
          </p>
          <Button disabled={busy} onClick={openDemo} className={`${accentCta} mt-4 w-full lg:w-auto lg:px-6`}>
            {busy ? 'Opening demo…' : 'Try the demo trip — no sign-up'}
          </Button>
          <div className="mt-6">
            <MyTrips />
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <form onSubmit={create} className={`${card} flex flex-col gap-4 p-5`}>
            <h2 className="text-lg font-extrabold">Create a trip</h2>
            <Field label="Trip name">
              <Input name="name" required placeholder="Rajasthan Trip" className={field} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="From">
                <Input name="origin" required placeholder="Delhi" className={field} />
              </Field>
              <Field label="To">
                <Input name="destination" required placeholder="Udaipur" className={field} />
              </Field>
              <Field label="Start date">
                <Input
                  name="startDate"
                  type="date"
                  required
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className={field}
                />
              </Field>
              <Field label="End date">
                <Input name="endDate" type="date" required min={start} className={field} />
              </Field>
              <Field label="Your name">
                <Input name="displayName" placeholder="Aman" autoComplete="given-name" className={field} />
              </Field>
              <Field label="Currency">
                <select name="currency" defaultValue="INR" className={field}>
                  <option value="INR">INR ₹</option>
                  <option value="USD">USD $</option>
                  <option value="EUR">EUR €</option>
                  <option value="GBP">GBP £</option>
                </select>
              </Field>
            </div>
            <Button type="submit" disabled={busy} className={cta}>
              {busy ? 'Creating…' : 'Create trip'}
            </Button>
          </form>

          {showCode ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (code.trim()) router.push(`/join/${encodeURIComponent(code.trim().toUpperCase())}`)
              }}
            >
              <Input
                autoFocus
                aria-label="Join code"
                placeholder="Join code"
                value={code}
                maxLength={6}
                onChange={(e) => setCode(e.target.value)}
                className={`${field} uppercase`}
              />
              <Button type="submit" className="h-12 rounded-lg px-6 font-bold">
                Join
              </Button>
            </form>
          ) : (
            <Button variant="outline" className={cta} onClick={() => setShowCode(true)}>
              Have a code? Join a trip
            </Button>
          )}
        </div>
      </div>
    </main>
  )
}
