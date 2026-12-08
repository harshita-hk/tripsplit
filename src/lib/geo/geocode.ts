import { searchPlaces } from './placeSearch'

export type LatLng = { lat: number; lng: number }

const ENDPOINT = 'https://nominatim.openstreetmap.org/search'
const GAP_MS = 1000 // Nominatim usage policy: at most one request per second
const TIMEOUT_MS = 5000

const cache = new Map<string, LatLng | null>()
let queue: Promise<unknown> = Promise.resolve()
let lastStart = 0

async function request(query: string): Promise<LatLng | null> {
  const wait = lastStart + GAP_MS - Date.now()
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
  lastStart = Date.now()
  try {
    const res = await fetch(`${ENDPOINT}?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) return null // not cached, so a later call can retry
    const [hit] = (await res.json()) as { lat?: string; lon?: string }[]
    const lat = Number(hit?.lat)
    const lng = Number(hit?.lon)
    const found = hit && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null
    cache.set(query.toLowerCase(), found)
    return found
  } catch {
    return null
  }
}

/** Photon first (better ranking, no strict rate limit); `null` when it has nothing or is unreachable. */
async function photon(query: string): Promise<LatLng | null> {
  const [hit] = await searchPlaces(query)
  return hit ? { lat: hit.lat, lng: hit.lng } : null
}

/** Look up a place name with Photon, then Nominatim. Calls are queued; resolves to null on any failure. */
export function geocode(name: string): Promise<LatLng | null> {
  const query = name.trim()
  if (!query) return Promise.resolve(null)
  const result = queue.then(() => {
    const hit = cache.get(query.toLowerCase())
    if (hit !== undefined) return hit
    return photon(query).then((found) => {
      if (found) {
        cache.set(query.toLowerCase(), found)
        return found
      }
      return request(query)
    })
  })
  queue = result
  return result
}
