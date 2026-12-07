'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { formatMoney } from '@/lib/money/format'
import type { Transfer } from '@/lib/money/types'
import { isValidVpa, upiLink } from '@/lib/upi'

export function MarkPaidButton({
  transfer,
  payeeVpa,
  payeeName = 'Trip member',
  note = 'TripSplit settlement',
  currency = 'INR',
  onMarkPaid,
}: {
  transfer: Transfer
  payeeVpa?: string | null
  payeeName?: string
  note?: string
  currency?: string
  onMarkPaid: (transfer: Transfer) => unknown
}) {
  const [busy, setBusy] = useState(false)
  const canUpi = currency === 'INR' && !!payeeVpa && isValidVpa(payeeVpa) && transfer.amount > 0

  async function markPaid() {
    const amount = formatMoney(transfer.amount, currency)
    if (!window.confirm(`Record ${amount} to ${payeeName} as paid?`)) return
    setBusy(true)
    try {
      await onMarkPaid(transfer)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not record the payment.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button className="h-9 rounded-md font-bold" disabled={busy} onClick={markPaid}>
        <Check /> {busy ? 'Saving…' : 'Mark paid'}
      </Button>
      {canUpi && (
        <a
          href={upiLink({ vpa: payeeVpa, name: payeeName, amountMinor: transfer.amount, note })}
          className="flex h-9 items-center rounded-md border border-accent px-3 text-sm font-bold text-accent-text"
        >
          Pay via UPI
        </a>
      )}
    </div>
  )
}
