/** Format integer minor units (paise) for display. Display only — never feed back into math. */
export function formatMoney(minor: number, currency: string): string {
  const whole = minor % 100 === 0
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(minor / 100)
}
