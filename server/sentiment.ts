import type { LanguageCode, NarrativeId } from '../src/shared/types.ts'
import { DEFAULT_GROQ_LLM_MODEL } from './config.ts'
import {
  clampScore,
  computeDeterministicSentiment,
  sanitizeDriverText,
  scoreToDirection,
  type NarrativeInputMetrics,
  type NarrativeSentimentResult,
  type SentimentBatchOutput,
} from './sentiment-deterministic.ts'

export {
  classifyHeadlineSentiment,
  computeDeterministicSentiment,
  scoreToDirection,
  summarizeNewsSentiment,
  type NarrativeInputMetrics,
  type NarrativeSentimentResult,
  type SentimentBatchOutput,
} from './sentiment-deterministic.ts'

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions'
const SENTIMENT_CACHE_TTL_MS = 5 * 60 * 1000

interface GroqSentimentCacheEntry {
  fetchedAt: number
  byNarrative: Map<NarrativeId, NarrativeSentimentResult>
}

export class SentimentEngine {
  private readonly groqApiKey?: string
  private readonly groqLlmModel: string
  private readonly fetchFn: typeof fetch
  private readonly now: () => number
  private readonly groqCache = new Map<LanguageCode, GroqSentimentCacheEntry>()

  constructor(
    deps: {
      groqApiKey?: string
      groqLlmModel?: string
      fetchFn?: typeof fetch
      now?: () => number
    } = {},
  ) {
    this.groqApiKey = deps.groqApiKey
    this.groqLlmModel = deps.groqLlmModel ?? DEFAULT_GROQ_LLM_MODEL
    this.fetchFn = deps.fetchFn ?? fetch
    this.now = deps.now ?? (() => Date.now())
  }

  async scoreNarratives(
    inputs: readonly NarrativeInputMetrics[],
    lang: LanguageCode,
  ): Promise<SentimentBatchOutput> {
    if (this.groqApiKey) {
      const currentTime = this.now()
      const cached = this.groqCache.get(lang)
      if (cached && currentTime - cached.fetchedAt < SENTIMENT_CACHE_TTL_MS) {
        return { source: 'groq', byNarrative: cached.byNarrative }
      }

      const groqResult = await this.tryGroqScoring(inputs, lang)
      if (groqResult) {
        this.groqCache.set(lang, { fetchedAt: currentTime, byNarrative: groqResult })
        return { source: 'groq', byNarrative: groqResult }
      }
    }

    const byNarrative = new Map<NarrativeId, NarrativeSentimentResult>()
    for (const input of inputs) {
      byNarrative.set(input.definition.id, computeDeterministicSentiment(input, lang))
    }
    return { source: 'deterministic', byNarrative }
  }

  private async tryGroqScoring(
    inputs: readonly NarrativeInputMetrics[],
    lang: LanguageCode,
  ): Promise<Map<NarrativeId, NarrativeSentimentResult> | null> {
    if (!this.groqApiKey) return null

    const compactContext = inputs.map(item => ({
      id: item.definition.id,
      name: item.definition.name,
      avgChange24hPct: Number(item.avgChange24hPct.toFixed(2)),
      avgFundingPct:
        item.avgFundingRate !== null ? Number((item.avgFundingRate * 100).toFixed(4)) : null,
      tokens: item.tokens.map(t => ({
        symbol: t.symbol,
        price: t.price,
        change24hPct: Number(t.change24hPct.toFixed(2)),
      })),
      headlines: item.news.slice(0, 3).map(n => n.title),
    }))

    const languageInstruction =
      lang === 'id'
        ? 'Write every "driver" in natural, concise Bahasa Indonesia (max 68 chars, zero emojis, plain text).'
        : 'Write every "driver" in crisp, concise English (max 68 chars, zero emojis, plain text).'

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10_000)

    try {
      const res = await this.fetchFn(GROQ_CHAT_URL, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.groqApiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: this.groqLlmModel,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You are Takyo, a crypto narrative sentiment radar for Even G2 smart glasses. Analyze ONLY the supplied live OKX metrics and live RSS headlines. Return strict JSON: {"narratives":[{"id":"...","sentimentScore":0-100,"driver":"..."}]}. ' +
                languageInstruction,
            },
            { role: 'user', content: JSON.stringify({ narratives: compactContext }) },
          ],
        }),
        signal: controller.signal,
      })

      if (!res.ok) return null

      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> }
      const rawContent = data.choices?.[0]?.message?.content
      if (!rawContent) return null

      const parsed = JSON.parse(rawContent) as {
        narratives?: Array<{ id?: string; sentimentScore?: number; driver?: string }>
      }
      if (!Array.isArray(parsed.narratives)) return null

      const byId = new Map<string, { sentimentScore?: number; driver?: string }>()
      for (const entry of parsed.narratives) {
        if (entry && typeof entry.id === 'string') byId.set(entry.id, entry)
      }

      const result = new Map<NarrativeId, NarrativeSentimentResult>()
      let validCount = 0
      for (const input of inputs) {
        const entry = byId.get(input.definition.id)
        const deterministic = computeDeterministicSentiment(input, lang)
        if (
          entry &&
          typeof entry.sentimentScore === 'number' &&
          Number.isFinite(entry.sentimentScore) &&
          typeof entry.driver === 'string' &&
          entry.driver.trim().length > 0
        ) {
          const score = clampScore(entry.sentimentScore)
          result.set(input.definition.id, {
            sentimentScore: score,
            sentimentDirection: scoreToDirection(score),
            driver: sanitizeDriverText(entry.driver),
          })
          validCount += 1
        } else {
          result.set(input.definition.id, deterministic)
        }
      }

      return validCount > 0 ? result : null
    } catch {
      return null
    } finally {
      clearTimeout(timer)
    }
  }
}
