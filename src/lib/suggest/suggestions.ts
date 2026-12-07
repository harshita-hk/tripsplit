export type Suggestions = { places: string[]; food: string[]; travelTip: string }
export type SuggestResponse = Suggestions | { unavailable: true }
export type SuggestRequest = { stopName: string; arriveAt?: string; days?: number }

const MAX_ITEMS = 5
const MAX_ITEM = 120
const MAX_TIP = 300
// suggestions must never state money; drop anything that quotes a price
const PRICE = /(₹|\$|€|£|\bRs\.?\s*\d|\bINR\b|\brupees?\b)/i

export function parseRequest(body: unknown): SuggestRequest | null {
  const { stopName, arriveAt, days } = (body ?? {}) as Record<string, unknown>
  if (typeof stopName !== 'string') return null
  const name = stopName.replace(/\s+/g, ' ').trim()
  if (!name || name.length > 80) return null
  return {
    stopName: name,
    arriveAt: typeof arriveAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(arriveAt) ? arriveAt.slice(0, 10) : undefined,
    days: typeof days === 'number' && Number.isInteger(days) && days > 0 && days <= 60 ? days : undefined,
  }
}

const clean = (value: unknown, max: number) =>
  typeof value === 'string' && !PRICE.test(value) ? value.trim().slice(0, max) : ''

const list = (value: unknown) =>
  Array.isArray(value) ? value.map((v) => clean(v, MAX_ITEM)).filter(Boolean).slice(0, MAX_ITEMS) : []

/** Validate the model's JSON text. null = nothing usable. */
export function parseSuggestions(text: string): Suggestions | null {
  let data: Record<string, unknown>
  try {
    data = JSON.parse(text) ?? {}
  } catch {
    return null
  }
  const result = { places: list(data.places), food: list(data.food), travelTip: clean(data.travelTip, MAX_TIP) }
  return result.places.length || result.food.length ? result : null
}
