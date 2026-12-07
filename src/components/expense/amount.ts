/** Parse typed text into integer paise without floating point. null = not a valid amount. */
export function parseAmount(text: string): number | null {
  const match = /^(\d{0,9})(?:\.(\d{0,2}))?$/.exec(text.replace(/[,\s]/g, ''))
  if (!match || (!match[1] && !match[2])) return null
  return Number(match[1] || 0) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

export function amountText(minor: number): string {
  const rupees = Math.floor(minor / 100)
  const paise = minor % 100
  return paise ? `${rupees}.${String(paise).padStart(2, '0')}` : String(rupees)
}
