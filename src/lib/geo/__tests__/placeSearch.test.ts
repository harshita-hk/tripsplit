import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearPlaceSearchCache, searchPlaces } from '../placeSearch'

const feature = (props: Record<string, unknown>, lon = 75.8, lat = 26.9) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [lon, lat] },
  properties: props,
})
const reply = (features: unknown[], ok = true) => ({ ok, json: async () => ({ type: 'FeatureCollection', features }) })
const urlOf = (fetch: ReturnType<typeof vi.fn>, call = 0) => new URL(String(fetch.mock.calls[call][0]))

beforeEach(() => clearPlaceSearchCache())
afterEach(() => vi.unstubAllGlobals())

describe('searchPlaces', () => {
  it('maps Photon features to places with a readable label and coordinates', async () => {
    const fetch = vi.fn(async () =>
      reply([
        feature({ osm_id: 1, osm_type: 'R', name: 'Jaipur', state: 'Rajasthan', country: 'India', osm_key: 'place', osm_value: 'city', type: 'city' }),
        feature(
          { osm_id: 2, osm_type: 'N', name: 'Jaipur Junction', city: 'Jaipur', state: 'Rajasthan', country: 'India', osm_key: 'railway', osm_value: 'station' },
          75.79,
          26.92,
        ),
        feature({ osm_id: 3, osm_type: 'W', name: 'Amber Fort', city: 'Amer', state: 'Rajasthan', country: 'India', osm_key: 'tourism', osm_value: 'attraction' }),
        feature({ osm_id: 4, osm_type: 'N', name: 'Jaipur International Airport', city: 'Jaipur', country: 'India', osm_key: 'aeroway', osm_value: 'aerodrome' }),
        feature({ osm_id: 5, osm_type: 'R', name: 'Rajasthan', country: 'India', osm_key: 'place', osm_value: 'state', type: 'state' }),
      ]),
    )
    vi.stubGlobal('fetch', fetch)
    const places = await searchPlaces('jaipur')
    expect(places.map((p) => p.label)).toEqual([
      'Jaipur, Rajasthan, India',
      'Jaipur Junction, Jaipur, Rajasthan, India',
      'Amber Fort, Amer, Rajasthan, India',
      'Jaipur International Airport, Jaipur, India',
      'Rajasthan, India',
    ])
    expect(places.map((p) => p.kind)).toEqual(['city', 'station', 'poi', 'airport', 'region'])
    expect(places[0]).toMatchObject({ name: 'Jaipur', lat: 26.9, lng: 75.8 })
    expect(places[1]).toMatchObject({ lat: 26.92, lng: 75.79 }) // GeoJSON is [lon, lat]
    expect(new Set(places.map((p) => p.id)).size).toBe(5)
  })

  it('asks Photon for 6 English results biased to the given point, defaulting to India', async () => {
    const fetch = vi.fn(async () => reply([]))
    vi.stubGlobal('fetch', fetch)
    await searchPlaces('Pushkar')
    const u = urlOf(fetch)
    expect(u.origin + u.pathname).toBe('https://photon.komoot.io/api/')
    expect(u.searchParams.get('q')).toBe('Pushkar')
    expect(u.searchParams.get('limit')).toBe('6')
    expect(u.searchParams.get('lang')).toBe('en')
    expect(u.searchParams.get('lat')).toBe('22.5')
    expect(u.searchParams.get('lon')).toBe('79')

    await searchPlaces('Pushkar', { bias: { lat: 26.5, lng: 74.5 } })
    const b = urlOf(fetch, 1)
    expect(b.searchParams.get('lat')).toBe('26.5')
    expect(b.searchParams.get('lon')).toBe('74.5')
  })

  it('needs at least 3 characters and does not call the network below that', async () => {
    const fetch = vi.fn(async () => reply([]))
    vi.stubGlobal('fetch', fetch)
    expect(await searchPlaces('Ja')).toEqual([])
    expect(await searchPlaces('  a ')).toEqual([])
    expect(fetch).not.toHaveBeenCalled()
  })

  it('removes duplicate labels, keeping the first', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        reply([
          feature({ osm_id: 1, osm_type: 'N', name: 'Ajmer', state: 'Rajasthan', country: 'India', osm_key: 'place', osm_value: 'city' }, 74.6, 26.4),
          feature({ osm_id: 2, osm_type: 'R', name: 'Ajmer', state: 'Rajasthan', country: 'India', osm_key: 'boundary', osm_value: 'administrative' }, 74.7, 26.5),
        ]),
      ),
    )
    const places = await searchPlaces('Ajmer')
    expect(places).toHaveLength(1)
    expect(places[0].lat).toBe(26.4)
  })

  it('skips features without a name or usable coordinates', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        reply([
          feature({ osm_id: 1, osm_type: 'N', country: 'India' }),
          { type: 'Feature', geometry: { coordinates: ['x', 'y'] }, properties: { name: 'Nowhere' } },
          feature({ osm_id: 3, osm_type: 'N', name: 'Udaipur', state: 'Rajasthan', country: 'India', osm_key: 'place', osm_value: 'city' }),
        ]),
      ),
    )
    expect((await searchPlaces('Udaipur')).map((p) => p.name)).toEqual(['Udaipur'])
  })

  it('returns [] on network errors, bad status and bad JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))))
    expect(await searchPlaces('Kolhapur')).toEqual([])
    vi.stubGlobal('fetch', vi.fn(async () => reply([], false)))
    expect(await searchPlaces('Kolhapur')).toEqual([])
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ nope: 1 }) })))
    expect(await searchPlaces('Kolhapur')).toEqual([])
  })

  it('caches successful answers per query (case-insensitive) and bias, but not failures', async () => {
    const fetch = vi.fn(async () =>
      reply([feature({ osm_id: 1, osm_type: 'N', name: 'Goa', country: 'India', osm_key: 'place', osm_value: 'state' })]),
    )
    vi.stubGlobal('fetch', fetch)
    await searchPlaces('Goa trip')
    await searchPlaces('goa TRIP')
    expect(fetch).toHaveBeenCalledTimes(1)
    await searchPlaces('goa trip', { bias: { lat: 15.3, lng: 74 } })
    expect(fetch).toHaveBeenCalledTimes(2)

    const failing = vi.fn(async () => Promise.reject(new Error('offline')))
    vi.stubGlobal('fetch', failing)
    await searchPlaces('Mumbai')
    await searchPlaces('Mumbai')
    expect(failing).toHaveBeenCalledTimes(2)
  })

  it('aborts when the caller aborts and returns []', async () => {
    const fetch = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
        }),
    )
    vi.stubGlobal('fetch', fetch)
    const controller = new AbortController()
    const pending = searchPlaces('Jodhpur', { signal: controller.signal })
    controller.abort()
    expect(await pending).toEqual([])
  })

  it('gives up after 4 seconds', async () => {
    vi.useFakeTimers()
    try {
      vi.stubGlobal(
        'fetch',
        vi.fn(
          (_url: string, init: RequestInit) =>
            new Promise((_resolve, reject) => {
              init.signal!.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
            }),
        ),
      )
      const pending = searchPlaces('Bikaner')
      await vi.advanceTimersByTimeAsync(4_100)
      expect(await pending).toEqual([])
    } finally {
      vi.useRealTimers()
    }
  })
})
