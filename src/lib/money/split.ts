import type { Share } from './types'

const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/**
 * Equal split in integer paise. base = floor(total / n); the remainder r is
 * handed out as +1 to the first r members when sorted by id (deterministic).
 */
export function equalSplit(total: number, memberIds: string[]): Share[] {
  if (!Number.isInteger(total) || total < 0) throw new Error('total must be a non-negative integer')
  if (memberIds.length === 0) throw new Error('cannot split among zero members')
  if (new Set(memberIds).size !== memberIds.length) throw new Error('duplicate member ids')
  const ids = [...memberIds].sort(byId)
  const base = Math.floor(total / ids.length)
  const r = total - base * ids.length
  return ids.map((memberId, i) => ({ memberId, amount: base + (i < r ? 1 : 0) }))
}

export function validateExact(
  total: number,
  shares: Share[],
): { ok: true } | { ok: false; diff: number } {
  const bad = shares.some((s) => !Number.isInteger(s.amount) || s.amount < 0)
  const diff = total - shares.reduce((sum, s) => sum + s.amount, 0)
  if (bad || diff !== 0) return { ok: false, diff }
  return { ok: true }
}
