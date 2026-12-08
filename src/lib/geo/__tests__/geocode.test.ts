import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { geocode } from '../geocode'
import { clearPlaceSearchCache } from '../placeSearch'

const reply = (body: unknown, ok = true) => ({ ok, json: async () => body })
const photonHit = (name: string, lon: number, lat: number) => ({
  features: [{ geometry: { coordinates: [lon, lat] }, properties: { name, osm_id: 1, osm_type: 'N', country: 'India' } }],
})
/** Routes by host so each service can be scripted separately. */
const stubFetch = (photon: () => unknown, nominatim: () => unknown) => {
  const fetch = vi.fn(async (url: string) => (String(url).includes('photon.komoot.io') ? photon() : nominatim()))
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const calls = (fetch: ReturnType<typeof vi.fn>, host: string) =>
  fetch.mock.calls.filter(([u]) => String(u).includes(host)).length

beforeEach(() => clearPlaceSearchCache())
afterEach(() => vi.unstubAllGlobals())

describe('geocode', () => {
  it('uses Photon first and caches the answer without calling Nominatim', async () => {
    const fetch = stubFetch(() => reply(photonHit('Jaipur', 75.8, 26.9)), () => reply([]))
    expect(await geocode('Jaipur')).toEqual({ lat: 26.9, lng: 75.8 })
    expect(await geocode('jaipur')).toEqual({ lat: 26.9, lng: 75.8 })
    expect(calls(fetch, 'photon.komoot.io')).toBe(1)
    expect(calls(fetch, 'nominatim')).toBe(0)
  })

  it('falls back to Nominatim when Photon has no match', async () => {
    const fetch = stubFetch(() => reply({ features: [] }), () => reply([{ lat: '24.6', lon: '73.7' }]))
    expect(await geocode('Udaipur Lake Palace')).toEqual({ lat: 24.6, lng: 73.7 })
    expect(calls(fetch, 'nominatim')).toBe(1)
  })

  it('falls back to Nominatim when Photon is down', async () => {
    stubFetch(() => Promise.reject(new Error('photon offline')), () => reply([{ lat: '26.4', lon: '74.6' }]))
    expect(await geocode('Ajmer')).toEqual({ lat: 26.4, lng: 74.6 })
  })

  it('resolves to null when both fail, and for empty names', async () => {
    stubFetch(() => Promise.reject(new Error('offline')), () => Promise.reject(new Error('offline')))
    expect(await geocode('Pushkar Lake')).toBeNull()
    expect(await geocode('  ')).toBeNull()
  })

  it('spaces Nominatim requests at least a second apart', async () => {
    const times: number[] = []
    stubFetch(
      () => reply({ features: [] }),
      () => (times.push(Date.now()), reply([])),
    )
    await Promise.all([geocode('Kolhapur'), geocode('Mapusa')])
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(990)
  })
})
