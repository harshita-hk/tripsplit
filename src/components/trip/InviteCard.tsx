'use client'

import { useSyncExternalStore } from 'react'
import { Copy, Share2 } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { Trip } from '@/lib/data'

const noSubscribe = () => () => {}

export const inviteLink = (code: string) => `${window.location.origin}/join/${code}`

export async function copyInvite(code: string) {
  try {
    await navigator.clipboard.writeText(inviteLink(code))
    toast.success('Invite link copied')
  } catch {
    toast.error(`Could not copy. Share the code ${code}.`)
  }
}

export async function shareInvite(trip: Trip) {
  if (!navigator.share) return copyInvite(trip.joinCode)
  try {
    await navigator.share({ title: `Join ${trip.name}`, url: inviteLink(trip.joinCode) })
  } catch {
    // the share dialog was dismissed
  }
}

export function InviteCard({ trip }: { trip: Trip }) {
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => '')
  return (
    <section className="rounded-3xl bg-primary p-4 text-primary-foreground">
      <div className="flex items-center gap-4">
        <div className="shrink-0 rounded-2xl bg-qr-bg p-2">
          <QRCodeSVG
            value={`${origin}/join/${trip.joinCode}`}
            size={84}
            bgColor="var(--qr-bg)"
            fgColor="var(--qr-fg)"
            title={`QR code to join ${trip.name}`}
          />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-wide uppercase opacity-80">Invite code</p>
          <p className="text-3xl font-extrabold tracking-[0.15em]">{trip.joinCode}</p>
          <p className="text-xs opacity-80">Scan or share the link — anyone can join, even mid-trip.</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          className="h-11 rounded-2xl bg-accent font-bold text-accent-foreground hover:bg-accent/85"
          onClick={() => copyInvite(trip.joinCode)}
        >
          <Copy /> Copy link
        </Button>
        <Button
          variant="outline"
          className="h-11 rounded-2xl border-primary-foreground/40 bg-transparent font-bold text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground dark:border-primary-foreground/40 dark:bg-transparent"
          onClick={() => shareInvite(trip)}
        >
          <Share2 /> Share
        </Button>
      </div>
    </section>
  )
}
