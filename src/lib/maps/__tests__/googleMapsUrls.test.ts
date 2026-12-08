import { describe, expect, it } from 'vitest'
import { legUrl, routeUrl, searchUrl, waypointNote } from '../googleMapsUrls'

const stop = (name: string, lat?: number, lng?: number) => ({ name, lat: lat ?? null, lng: lng ?? null })
const delhi = stop('Delhi', 28.6139, 77.209)
const udaipur = stop('Udaipur', 24.5854, 73.7125)
const DIR = 'https://www.google.com/maps/dir/?api=1'
const SEARCH = 'https://www.google.com/maps/search/?api=1'
const many = (n: number) => Array.from({ length: n }, (_, i) => stop(`S${i}`))

describe('routeUrl', () => {
  it('goes from the first stop to the last through the ones in between, in order', () => {
    expect(routeUrl([delhi, stop('Jaipur', 26.9124, 75.7873), stop('Ajmer'), udaipur])).toBe(
      `${DIR}&origin=28.6139%2C77.209&destination=24.5854%2C73.7125&waypoints=26.9124%2C75.7873%7CAjmer&travelmode=driving`,
    )
  })

  it('leaves out waypoints for a two-stop route and encodes names', () => {
    expect(routeUrl([stop('New Delhi'), stop('Fort & Lake|View')])).toBe(
      `${DIR}&origin=New%20Delhi&destination=Fort%20%26%20Lake%7CView&travelmode=driving`,
    )
  })

  it('does not let a pipe in a name split one waypoint into two', () => {
    const url = new URL(routeUrl([delhi, stop('A|B'), udaipur]))
    expect(url.searchParams.get('waypoints')?.split('|')).toEqual(['A B'])
  })

  it('keeps the first 9 stops in between', () => {
    const url = new URL(routeUrl(many(13)))
    expect(url.searchParams.get('waypoints')?.split('|')).toEqual(many(10).slice(1).map((s) => s.name))
    expect(url.searchParams.get('destination')).toBe('S12')
  })
})

describe('waypointNote', () => {
  it('speaks up only when Google may drop stops', () => {
    expect(waypointNote(5)).toBeNull() // 3 in between fits everywhere
    expect(waypointNote(6)).toMatch(/phone browser/)
    expect(waypointNote(11)).toMatch(/phone browser/)
    expect(waypointNote(12)).toMatch(/first 9/)
  })
})

describe('legUrl', () => {
  it.each([
    ['car', 'driving'],
    ['bike', 'driving'],
    ['bus', 'transit'],
    ['train', 'transit'],
    ['walk', 'walking'],
    [null, 'driving'],
  ] as const)('%s uses %s directions', (mode, travelmode) => {
    expect(legUrl(delhi, udaipur, mode)).toBe(
      `${DIR}&origin=28.6139%2C77.209&destination=24.5854%2C73.7125&travelmode=${travelmode}`,
    )
  })

  it('shows the destination for a flight', () => {
    expect(legUrl(delhi, udaipur, 'flight')).toBe(searchUrl(udaipur))
  })
})

describe('searchUrl', () => {
  it('searches by coordinates, else by name', () => {
    expect(searchUrl(delhi)).toBe(`${SEARCH}&query=28.6139%2C77.209`)
    expect(searchUrl(stop('Pushkar'))).toBe(`${SEARCH}&query=Pushkar`)
    expect(searchUrl({ name: 'Equator', lat: 0, lng: 0 })).toBe(`${SEARCH}&query=0%2C0`)
  })
})
