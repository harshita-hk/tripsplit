'use client'

import { useState } from 'react'
import { Ellipsis, Lock, LockOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { accentCta } from '@/components/shared/ui'
import { useTrip } from '@/hooks/useTrip'
import { useTripMutation } from '@/hooks/useTripMutation'

/** The trip header's ⋯ menu: closing and reopening, for admins. */
export function TripMenu({ tripId }: { tripId: string }) {
  const { trip, isAdmin } = useTrip(tripId)
  const mutation = useTripMutation(tripId)
  const [confirming, setConfirming] = useState(false)
  if (!trip || !isAdmin) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="outline" size="icon-lg" className="rounded-md" aria-label="Trip options" />}
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-40">
          {trip.status === 'closed' ? (
            <DropdownMenuItem
              className="h-10 px-3 font-semibold"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate((r) => r.reopenTrip(tripId))}
            >
              <LockOpen /> Reopen trip
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem className="h-10 px-3 font-semibold" onClick={() => setConfirming(true)}>
              <Lock /> Close trip
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="max-w-xs">
          <DialogTitle className="text-lg font-extrabold">Close this trip?</DialogTitle>
          <DialogDescription>
            Closing locks expenses and shows the final summary to everyone. You can reopen it.
          </DialogDescription>
          <Button
            className={accentCta}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate((r) => r.closeTrip(tripId), { onSuccess: () => setConfirming(false) })}
          >
            Close trip
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
