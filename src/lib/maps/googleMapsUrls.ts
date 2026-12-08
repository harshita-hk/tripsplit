/**
 * Links into Google Maps using its documented Maps URLs, which need no API key.
 * https://developers.google.com/maps/documentation/urls/get-started
 */
import type { TravelMode } from '@/lib/data/types'

type Place = { name: string; lat?: number | null; lng?: number | null }

const BASE = 'https://www.google.com/maps'
/** Google's limit for waypoints; phone browsers take fewer. */
const MAX_WAYPOINTS = 9
const MAX_WAYPOINTS_MOBILE_BROWSER = 3

const MODES: Record<Exclude<TravelMode, 'flight'>, 'driving' | 'transit' | 'walking'> = {
  car: 'driving',
  bike: 'driving',
  bus: 'transit',
  train: 'transit',
  walk: 'walking',
}

const place = ({ name, lat, lng }: Place) => (lat != null && lng != null ? `${lat},${lng}` : name)
const param = (value: string) => encodeURIComponent(value)

function directions(from: Place, to: Place, travelmode: string, via: Place[] = []) {
  // `|` separates waypoints, so it cannot appear inside one
  const waypoints = via.slice(0, MAX_WAYPOINTS).map((s) => param(place(s).replaceAll('|', ' ')))
  return (
    `${BASE}/dir/?api=1&origin=${param(place(from))}&destination=${param(place(to))}` +
    (waypoints.length ? `&waypoints=${waypoints.join('%7C')}` : '') +
    `&travelmode=${travelmode}`
  )
}

export const searchUrl = (stop: Place) => `${BASE}/search/?api=1&query=${param(place(stop))}`

/** The whole route, driving. Needs at least two stops; only the first 9 in between are included. */
export const routeUrl = (stops: Place[]) =>
  directions(stops[0], stops[stops.length - 1], 'driving', stops.slice(1, -1))

/** One leg. Maps has no flight directions, so a flight shows where it lands. */
export const legUrl = (from: Place, to: Place, mode: TravelMode | null) =>
  mode === 'flight' ? searchUrl(to) : directions(from, to, MODES[mode ?? 'car'])

/** What to tell people when the full route may not fit in Google Maps. */
export function waypointNote(stopCount: number): string | null {
  const between = stopCount - 2
  if (between > MAX_WAYPOINTS) return 'Google Maps takes the first 9 stops in between; later ones are left out.'
  if (between > MAX_WAYPOINTS_MOBILE_BROWSER)
    return 'In a phone browser, Google Maps may show only 3 of the stops in between.'
  return null
}
