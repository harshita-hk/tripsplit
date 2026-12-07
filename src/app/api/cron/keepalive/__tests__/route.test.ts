import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GET } from '../route'

const req = (auth?: string) =>
  new Request('http://localhost/api/cron/keepalive', { headers: auth ? { authorization: auth } : {} })

describe('GET /api/cron/keepalive auth', () => {
  const saved = process.env.CRON_SECRET
  beforeEach(() => {
    process.env.CRON_SECRET = 's3cret'
  })
  afterEach(() => {
    if (saved === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = saved
  })

  it('401 without header', async () => {
    expect((await GET(req())).status).toBe(401)
  })
  it('401 with wrong secret', async () => {
    expect((await GET(req('Bearer nope'))).status).toBe(401)
  })
  it('401 when CRON_SECRET is unset, even for "Bearer undefined"', async () => {
    delete process.env.CRON_SECRET
    expect((await GET(req('Bearer undefined'))).status).toBe(401)
  })
})
