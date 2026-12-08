import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { askGemini, modelList } from '../generate'

const GOOD = JSON.stringify({ places: ['Amber Fort'], food: ['Ghewar'], travelTip: 'Go early.' })
const busy = Object.assign(new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}'), { status: 503 })
const limited = Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 })
const missing = Object.assign(new Error('model not found'), { status: 404 })

/** A fake Gemini client: each call takes the next outcome (an Error is thrown, a string is returned). */
function client(...outcomes: (string | Error)[]) {
  const models: string[] = []
  return {
    models: {
      generateContent: vi.fn(async ({ model }: { model: string }) => {
        models.push(model)
        const next = outcomes.shift() ?? busy
        if (next instanceof Error) throw next
        return { text: next }
      }),
    },
    asked: models,
  }
}

const ask = async (fake: ReturnType<typeof client>, signal = new AbortController().signal) => {
  const result = askGemini(fake, { stopName: 'Jaipur' }, ['lite', 'flash', 'old'], signal)
  result.catch(() => {})
  await vi.runAllTimersAsync()
  return result
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('askGemini', () => {
  it('answers with the first model when it works', async () => {
    const fake = client(GOOD)
    await expect(ask(fake)).resolves.toMatchObject({ model: 'lite', suggestions: { places: ['Amber Fort'] } })
    expect(fake.asked).toEqual(['lite'])
  })

  it.each([busy, limited, new Error('This model is currently experiencing high demand. UNAVAILABLE')])(
    'retries the same model once when it is busy: %s',
    async (error) => {
      const fake = client(error, GOOD)
      await expect(ask(fake)).resolves.toMatchObject({ model: 'lite' })
      expect(fake.asked).toEqual(['lite', 'lite'])
    },
  )

  it('waits about a second before retrying', async () => {
    const fake = client(busy, GOOD)
    const result = askGemini(fake, { stopName: 'Jaipur' }, ['lite'], new AbortController().signal)
    await vi.advanceTimersByTimeAsync(900)
    expect(fake.asked).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(200)
    await expect(result).resolves.toMatchObject({ model: 'lite' })
  })

  it('then tries the fallbacks in order, skipping one that fails', async () => {
    const fake = client(busy, busy, missing, GOOD)
    await expect(ask(fake)).resolves.toMatchObject({ model: 'old' })
    expect(fake.asked).toEqual(['lite', 'lite', 'flash', 'old'])
  })

  it('gives up with the last error when every model is busy', async () => {
    const fake = client()
    await expect(ask(fake)).rejects.toBe(busy)
    expect(fake.asked).toEqual(['lite', 'lite', 'flash', 'old'])
  })

  it('does not retry an error that retrying cannot fix', async () => {
    const fake = client(missing, GOOD)
    await expect(ask(fake)).rejects.toBe(missing)
    expect(fake.asked).toEqual(['lite'])
  })

  it('stops when the overall time budget runs out', async () => {
    const budget = new AbortController()
    const fake = client()
    const result = askGemini(fake, { stopName: 'Jaipur' }, ['lite', 'flash'], budget.signal)
    const failed = expect(result).rejects.toBe(busy)
    await vi.advanceTimersByTimeAsync(100)
    budget.abort()
    await failed
    expect(fake.asked).toEqual(['lite'])
  })

  it('hands the shared budget to the client', async () => {
    const budget = new AbortController()
    const fake = client(GOOD)
    await ask(fake, budget.signal)
    expect(fake.models.generateContent).toHaveBeenCalledWith(
      expect.objectContaining({ config: expect.objectContaining({ abortSignal: budget.signal }) }),
    )
  })
})

describe('modelList', () => {
  it('puts the main model first and reads fallbacks from the environment', () => {
    expect(modelList({})).toEqual(['gemini-3.5-flash-lite', 'gemini-3.5-flash'])
    expect(modelList({ GEMINI_MODEL: 'a', GEMINI_FALLBACK_MODELS: ' b, a ,c,' })).toEqual(['a', 'b', 'c'])
  })
})
