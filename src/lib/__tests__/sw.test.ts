import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

const ORIGIN = 'https://tripsplit.test'
const source = readFileSync(path.resolve(__dirname, '../../../public/sw.js'), 'utf8')

function load(network: () => Promise<unknown>) {
  const handlers: Record<string, (e: unknown) => void> = {}
  const offline = { offline: true }
  const cache = { add: vi.fn(), put: vi.fn(), addAll: vi.fn() }
  const fetch = vi.fn(network)
  vm.runInNewContext(source, {
    self: {
      location: { origin: ORIGIN },
      addEventListener: (type: string, fn: (e: unknown) => void) => (handlers[type] = fn),
      skipWaiting: vi.fn(),
      clients: { claim: vi.fn() },
    },
    caches: {
      open: async () => cache,
      match: async () => offline,
      keys: async () => [],
      delete: vi.fn(),
    },
    fetch,
    URL,
    Request: class {},
  })
  const request = (url: string, mode = 'navigate', method = 'GET') => {
    let response: Promise<unknown> | undefined
    handlers.fetch({
      request: { url, mode, method },
      respondWith: (r: Promise<unknown>) => (response = r),
    })
    return response
  }
  return { request, cache, offline }
}

const online = async () => ({ ok: true })
const down = async () => {
  throw new TypeError('offline')
}

describe('service worker', () => {
  it('serves pages from the network and stores nothing', async () => {
    const sw = load(online)
    await expect(sw.request(`${ORIGIN}/t/abc`)).resolves.toEqual({ ok: true })
    expect(sw.cache.put).not.toHaveBeenCalled()
  })

  it('shows the offline page when a page cannot be fetched', async () => {
    const sw = load(down)
    await expect(sw.request(`${ORIGIN}/t/abc/summary`)).resolves.toBe(sw.offline)
  })

  it.each([
    ['Supabase', 'https://x.supabase.co/rest/v1/trips', 'cors', 'GET'],
    ['API routes', `${ORIGIN}/api/suggest`, 'cors', 'POST'],
    ['API navigations', `${ORIGIN}/api/cron/keepalive`, 'navigate', 'GET'],
    ['other origins', 'https://tile.openstreetmap.org/1/1/1.png', 'no-cors', 'GET'],
    ['assets', `${ORIGIN}/_next/static/chunk.js`, 'no-cors', 'GET'],
  ])('leaves %s to the browser', (_name, url, mode, method) => {
    expect(load(online).request(url, mode, method)).toBeUndefined()
  })
})
