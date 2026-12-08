import { CircleCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { relativeTime } from '@/components/activity/describe'
import { MemberAvatar } from '@/components/shared/MemberAvatar'
import type { Payment, TripMember } from '@/lib/data'
import { formatMoney } from '@/lib/money/format'
import type { Transfer } from '@/lib/money/types'
import { isValidVpa, upiLink } from '@/lib/upi'

type Common = {
  members: Map<string, TripMember>
  meId: string
  currency: string
}

/** Who the row is about, from the viewer's side. */
function parties({ from, to }: Transfer, members: Map<string, TripMember>, meId: string) {
  const payer = members.get(from)
  const payee = members.get(to)
  return {
    payer,
    payee,
    paying: from === meId,
    receiving: to === meId,
    // the avatar shows the other person
    shown: from === meId ? payee : payer,
  }
}

export function DueRow({
  transfer,
  members,
  meId,
  currency,
  tripName,
  isAdmin,
  onMark,
}: Common & { transfer: Transfer; tripName: string; isAdmin: boolean; onMark: () => void }) {
  const { payer, payee, paying, receiving, shown } = parties(transfer, members, meId)
  if (!payer || !payee || !shown) return null
  const amount = <strong className="font-extrabold text-accent-text">{formatMoney(transfer.amount, currency)}</strong>
  const action = receiving ? 'Mark received' : paying ? 'I’ve paid' : isAdmin ? 'Mark paid' : null
  const vpa = paying && currency === 'INR' && payee.upiVpa && isValidVpa(payee.upiVpa) ? payee.upiVpa : null

  return (
    <li className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <MemberAvatar name={shown.name} color={shown.color} />
        <p className="min-w-0 flex-1 font-semibold">
          {paying ? `You pay ${payee.name} ` : `${payer.name} pays ${receiving ? 'you' : payee.name} `}
          {amount}
        </p>
      </div>
      {action && (
        <div className="flex flex-wrap justify-end gap-2">
          {vpa && (
            <a
              href={upiLink({ vpa, name: payee.name, amountMinor: transfer.amount, note: tripName })}
              className="flex h-10 items-center rounded-md border border-accent px-4 text-sm font-bold text-accent-text"
            >
              Pay via UPI
            </a>
          )}
          <Button
            variant={paying || receiving ? 'default' : 'outline'}
            className="h-10 rounded-md px-4 font-bold"
            onClick={onMark}
          >
            {action}
          </Button>
        </div>
      )}
    </li>
  )
}

export function PaidRow({
  payment,
  members,
  meId,
  currency,
  canUndo,
  busy,
  onUndo,
}: Common & { payment: Payment; canUndo: boolean; busy: boolean; onUndo: () => void }) {
  const { payer, payee, paying, receiving, shown } = parties(payment, members, meId)
  if (!payer || !payee || !shown) return null

  return (
    <li className="flex items-center gap-3 p-4">
      <MemberAvatar name={shown.name} color={shown.color} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-muted-foreground">
          {paying ? `You paid ${payee.name}` : `${payer.name} paid ${receiving ? 'you' : payee.name}`}{' '}
          {formatMoney(payment.amount, currency)}
        </p>
        <p className="flex flex-wrap items-center gap-x-1 text-sm text-success">
          <CircleCheck className="size-4" aria-hidden />
          <span className="font-bold">Paid</span>
          <span className="text-muted-foreground">· {relativeTime(payment.paidAt)}</span>
          {canUndo && (
            <>
              <span className="text-muted-foreground" aria-hidden>
                ·
              </span>
              <button
                type="button"
                className="-my-2 px-1 py-2 font-bold text-accent-text underline disabled:opacity-50"
                disabled={busy}
                onClick={onUndo}
              >
                Undo
              </button>
            </>
          )}
        </p>
      </div>
    </li>
  )
}
