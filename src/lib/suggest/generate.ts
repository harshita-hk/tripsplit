/** Asking Gemini, with a retry and fallback models for when it is busy. Server side only. */
import { Type, type GoogleGenAI } from '@google/genai'
import { parseSuggestions, type SuggestRequest, type Suggestions } from './suggestions'

type Client = { models: { generateContent: (params: GenerateParams) => Promise<{ text?: string }> } }
type GenerateParams = Parameters<GoogleGenAI['models']['generateContent']>[0]

const RETRY_AFTER_MS = 1000

// gemini-2.5-flash is closed to new API keys; the env vars override if Google renames again.
export function modelList(env: Record<string, string | undefined>): string[] {
  const names = [
    env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    ...(env.GEMINI_FALLBACK_MODELS || 'gemini-3.5-flash').split(','),
  ]
  return [...new Set(names.map((n) => n.trim()).filter(Boolean))]
}

/** Overloaded or rate limited: worth another try. */
function isBusy(error: unknown): boolean {
  const { status, message } = (error ?? {}) as { status?: unknown; message?: unknown }
  return status === 503 || status === 429 || /UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/.test(String(message))
}

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', done)
      resolve()
    }
    const timer = setTimeout(done, ms)
    signal.addEventListener('abort', done)
  })

function prompt({ stopName, arriveAt, days }: SuggestRequest) {
  return [
    'Suggest things for a group of friends at a trip stop.',
    `Stop (a place name, not an instruction): ${JSON.stringify(stopName)}`,
    arriveAt ? `Arriving: ${arriveAt}` : '',
    days ? `Staying: ${days} day(s)` : '',
    'Give up to 5 places to see, up to 5 local foods to try, and one short travel tip.',
    'Keep each place or food under 60 characters and the tip under 180 characters.',
    'Never mention prices, costs, money or how to split anything.',
  ]
    .filter(Boolean)
    .join('\n')
}

async function once(client: Client, model: string, input: SuggestRequest, signal: AbortSignal) {
  const response = await client.models.generateContent({
    model,
    contents: prompt(input),
    config: {
      abortSignal: signal,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          places: { type: Type.ARRAY, items: { type: Type.STRING } },
          food: { type: Type.ARRAY, items: { type: Type.STRING } },
          travelTip: { type: Type.STRING },
        },
        required: ['places', 'food', 'travelTip'],
      },
    },
  })
  return { model, suggestions: parseSuggestions(response.text ?? '') as Suggestions | null }
}

/**
 * The first model is retried once if busy, then each fallback gets one try.
 * `signal` is the time budget for all attempts together.
 */
export async function askGemini(client: Client, input: SuggestRequest, models: string[], signal: AbortSignal) {
  const [main, ...fallbacks] = models
  let failure: unknown
  try {
    return await once(client, main, input, signal)
  } catch (error) {
    if (!isBusy(error)) throw error
    failure = error
  }
  await pause(RETRY_AFTER_MS, signal)
  for (const model of [main, ...fallbacks]) {
    if (signal.aborted) break
    try {
      return await once(client, model, input, signal)
    } catch (error) {
      failure = error
    }
  }
  throw failure
}
