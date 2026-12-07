import { afterEach, describe, expect, it, vi } from 'vitest'
import { geocode } from '../geocode'

const reply = (body: unknown, ok = true) => ({ ok, json: async () => body })

afterEach(() => vi.unstubAllGlobals())

describe('geocode', () => {
  it('returns coordinates and caches them', async () => {
    const fetch = vi.fn(async () => reply([{ lat: '26.9', lon: '75.8' }]))
    vi.stubGlobal('fetch', fetch)
    expect(await geocode('Jaipur')).toEqual({ lat: 26.9, lng: 75.8 })
    expect(await geocode('jaipur')).toEqual({ lat: 26.9, lng: 75.8 })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('resolves to null on errors and empty names', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))))
    expect(await geocode('Ajmer')).toBeNull()
    expect(await geocode('  ')).toBeNull()
  })

  it('spaces requests at least a second apart', async () => {
    const times: number[] = []
    vi.stubGlobal('fetch', vi.fn(async () => (times.push(Date.now()), reply([]))))
    await Promise.all([geocode('Pushkar'), geocode('Udaipur')])
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(990)
  })
})
