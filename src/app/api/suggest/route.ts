import { GoogleGenAI } from '@google/genai'
import { askGemini, modelList } from '@/lib/suggest/generate'
import { parseRequest, type Suggestions } from '@/lib/suggest/suggestions'

const TIMEOUT_MS = 8000
const PER_MINUTE = 20

// Best-effort, per server instance: this endpoint is public and the quota is a free tier.
const cache = new Map<string, Suggestions>()
let recent: number[] = []

const unavailable = () => Response.json({ unavailable: true })

export async function POST(request: Request) {
  const input = parseRequest(await request.json().catch(() => null))
  if (!input) return Response.json({ error: 'stopName is required' }, { status: 400 })
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return unavailable()

  const key = JSON.stringify([input.stopName.toLowerCase(), input.arriveAt?.slice(0, 7), input.days])
  const cached = cache.get(key)
  if (cached && !input.fresh) return Response.json(cached)

  const now = Date.now()
  recent = recent.filter((t) => now - t < 60_000)
  if (recent.length >= PER_MINUTE) return unavailable()
  recent.push(now)

  try {
    const client = new GoogleGenAI({ apiKey })
    const { model, suggestions: result } = await askGemini(
      client,
      input,
      modelList(process.env),
      AbortSignal.timeout(TIMEOUT_MS),
    )
    if (process.env.NODE_ENV !== 'production') {
      console.info(`suggest answered by ${model}${result ? '' : ' (nothing usable)'}`)
    }
    if (!result) return unavailable()
    if (cache.size >= 200) cache.clear()
    cache.set(key, result)
    return Response.json(result)
  } catch (error) {
    console.error('suggest failed:', error instanceof Error ? error.message : error)
    return unavailable()
  }
}
