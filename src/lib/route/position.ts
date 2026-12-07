const MIN_GAP = 1e-6

/** Fractional position for a stop inserted between neighbours a and b (null = open end). */
export function positionBetween(a: number | null, b: number | null): number {
  if (a === null && b === null) return 1
  if (a === null) return (b as number) - 1
  if (b === null) return a + 1
  return (a + b) / 2
}

export function needsRenormalise(a: number, b: number): boolean {
  return Math.abs(b - a) < MIN_GAP
}
