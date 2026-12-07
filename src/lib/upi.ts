const VPA = /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9.-]{1,64}$/

export const isValidVpa = (vpa: string): boolean => VPA.test(vpa.trim())

/** A `upi://pay` deep link. INR only; the amount is integer paise. */
export function upiLink({
  vpa,
  name,
  amountMinor,
  note,
}: {
  vpa: string
  name: string
  amountMinor: number
  note: string
}): string {
  if (!isValidVpa(vpa)) throw new Error('invalid UPI ID')
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0)
    throw new Error('amount must be a positive whole number of paise')
  const rupees = `${Math.floor(amountMinor / 100)}.${String(amountMinor % 100).padStart(2, '0')}`
  // `@` stays literal: some UPI apps do not decode %40
  const pa = encodeURIComponent(vpa.trim()).replace('%40', '@')
  return `upi://pay?pa=${pa}&pn=${encodeURIComponent(name)}&am=${rupees}&cu=INR&tn=${encodeURIComponent(note)}`
}
