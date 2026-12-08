import type { LatLng } from './geocode'

export type PlaceKind = 'city' | 'region' | 'station' | 'airport' | 'poi' | 'place'

export type PlaceResult = {
  id: string
  name: string
  /** "Jaipur, Rajasthan, India" */
  label: string
  lat: number
  lng: number
  kind: PlaceKind
}

const ENDPOINT = 'https://photon.komoot.io/api/'
const MIN_CHARS = 3
const TIMEOUT_MS = 4000
/** Rough centre of India: results nearer to it rank higher when the caller has no better hint. */
const DEFAULT_BIAS: LatLng = { lat: 22.5, lng: 79 }

const cache = new Map<string, PlaceResult[]>()

export const clearPlaceSearchCache = () => cache.clear()

type Properties = Record<string, string | number | undefined>

const CITY_VALUES = new Set(['city', 'town', 'village', 'hamlet', 'suburb', 'locality', 'neighbourhood', 'quarter', 'municipality'])
const REGION_VALUES = new Set(['state', 'country', 'county', 'region', 'state_district', 'district', 'island'])

function kindOf(p: Properties): PlaceKind {
  const key = String(p.osm_key ?? '')
  const value = String(p.osm_value ?? '')
  if (key === 'aeroway' || value === 'aerodrome' || value === 'airport') return 'airport'
  if (value === 'station' || value === 'bus_station' || value === 'halt' || value === 'tram_stop') return 'station'
  if (key === 'place') return REGION_VALUES.has(value) ? 'region' : CITY_VALUES.has(value) ? 'city' : 'place'
  if (key === 'boundary') return 'region'
  if (['tourism', 'historic', 'leisure', 'natural', 'amenity', 'shop', 'building'].includes(key)) return 'poi'
  return 'place'
}

function labelOf(p: Properties): string {
  const name = String(p.name ?? '').trim()
  const locality = p.city ?? p.district ?? p.county
  const parts: string[] = []
  for (const part of [name, locality, p.state, p.country]) {
    const text = String(part ?? '').trim()
    if (text && !parts.includes(text)) parts.push(text)
  }
  return parts.join(', ')
}

type Feature = { geometry?: { coordinates?: unknown[] }; properties?: Properties }

function toPlace(f: Feature): PlaceResult | null {
  const p = f.properties ?? {}
  const name = String(p.name ?? '').trim()
  const [lon, lat] = (f.geometry?.coordinates ?? []).map(Number) // GeoJSON order is [lon, lat]
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null
  const label = labelOf(p)
  const id = p.osm_id !== undefined ? `${p.osm_type ?? ''}${p.osm_id}` : `${label}@${lat},${lon}`
  return { id, name, label, lat, lng: lon, kind: kindOf(p) }
}

/**
 * Search places with Photon (OpenStreetMap data, no API key). Callers debounce and pass an
 * AbortSignal to cancel a superseded request. Resolves to [] for short queries and on any failure.
 */
export async function searchPlaces(
  query: string,
  options: { signal?: AbortSignal; bias?: LatLng } = {},
): Promise<PlaceResult[]> {
  const q = query.trim()
  if (q.length < MIN_CHARS) return []
  const bias = options.bias ?? DEFAULT_BIAS
  const key = `${q.toLowerCase()}|${bias.lat.toFixed(1)},${bias.lng.toFixed(1)}`
  const cached = cache.get(key)
  if (cached) return cached

  const controller = new AbortController()
  const abort = () => controller.abort()
  options.signal?.addEventListener('abort', abort)
  if (options.signal?.aborted) controller.abort()
  const timer = setTimeout(abort, TIMEOUT_MS)
  try {
    const url = new URL(ENDPOINT)
    url.searchParams.set('q', q)
    url.searchParams.set('limit', '6')
    url.searchParams.set('lang', 'en')
    url.searchParams.set('lat', String(bias.lat))
    url.searchParams.set('lon', String(bias.lng))
    const res = await fetch(url.toString(), { signal: controller.signal })
    if (!res.ok) return []
    const body = (await res.json()) as { features?: Feature[] }
    if (!Array.isArray(body.features)) return []
    const seen = new Set<string>()
    const places: PlaceResult[] = []
    for (const feature of body.features) {
      const place = toPlace(feature)
      if (!place || seen.has(place.label)) continue
      seen.add(place.label)
      places.push(place)
    }
    cache.set(key, places)
    return places
  } catch {
    return []
  } finally {
    clearTimeout(timer)
    options.signal?.removeEventListener('abort', abort)
  }
}
