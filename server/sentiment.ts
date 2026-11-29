import type {
  LanguageCode,
  NarrativeDefinition,
  NarrativeId,
  NewsItem,
  NewsSentimentSummary,
  SentimentDirection,
  TokenQuote,
} from '../src/shared/types.ts'

import { DEFAULT_GROQ_LLM_MODEL } from './config.ts'

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions'
const SENTIMENT_CACHE_TTL_MS = 5 * 60 * 1000

const BULLISH_TERMS = [
  'surge',
  'rally',
  'soar',
  'climb',
  'climbs',
  'gain',
  'gains',
  'bullish',
  'breakout',
  'demand',
  'adoption',
  'inflow',
  'inflows',
  'launch',
  'record',
  'growth',
  'upgrade',
  'partnership',
  'approval',
  'high',
]

const BEARISH_TERMS = [
  'drop',
  'drops',
  'slip',
  'slips',
  'fall',
  'falls',
  'plunge',
  'crash',
  'bearish',
  'outflow',
  'outflows',
  'hack',
  'exploit',
  'lawsuit',
  'sec',
  'ban',
  'bans',
  'selloff',
  'sell-off',
  'liquidation',
  'decline',
  'slump',
]

export interface NarrativeInputMetrics {
  definition: NarrativeDefinition
  tokens: TokenQuote[]
  avgChange24hPct: number
  avgFundingRate: number | null
  news: NewsItem[]
}

export interface NarrativeSentimentResult {
  sentimentScore: number
  sentimentDirection: SentimentDirection
  driver: string
}

export interface SentimentBatchOutput {
  source: 'groq' | 'deterministic'
  byNarrative: Map<NarrativeId, NarrativeSentimentResult>
}

export function scoreToDirection(score: number): SentimentDirection {
  if (score >= 60) return 'BULL'
  if (score <= 40) return 'BEAR'
  return 'NEUTRAL'
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)))
}

function sanitizeDriverText(input: string): string {
  // Keep 1-line clean ASCII/Latin text without emojis or newlines for G2 compatibility.
  return input
    .replace(/[\r\n]+/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 110)
}

function headlinePolarityScore(title: string): number {
  let score = 0
  const words = title.toLowerCase().split(/[^a-z0-9-]+/)
  for (const word of words) {
    if (BULLISH_TERMS.includes(word)) score += 1
    if (BEARISH_TERMS.includes(word)) score -= 1
  }
  return score
}

export function classifyHeadlineSentiment(title: string): SentimentDirection {
  const polarity = headlinePolarityScore(title)
  if (polarity > 0) return 'BULL'
  if (polarity < 0) return 'BEAR'
  return 'NEUTRAL'
}

export function summarizeNewsSentiment(news: readonly NewsItem[]): NewsSentimentSummary {
  let bullishCount = 0
  let bearishCount = 0
  let neutralCount = 0

  for (const item of news) {
    if (item.sentiment === 'BULL') bullishCount += 1
    else if (item.sentiment === 'BEAR') bearishCount += 1
    else neutralCount += 1
  }

  const direction: SentimentDirection =
    bullishCount > bearishCount ? 'BULL' : bearishCount > bullishCount ? 'BEAR' : 'NEUTRAL'

  return {
    direction,
    bullishCount,
    bearishCount,
    neutralCount,
    totalCount: news.length,
  }
}

function headlineSentimentDelta(news: NewsItem[]): number {
  if (news.length === 0) return 0
  let delta = 0
  for (const item of news.slice(0, 5)) {
    delta += headlinePolarityScore(item.title) * 3.5
  }
  return Math.max(-18, Math.min(18, delta))
}

function formatSignedPct(val: number): string {
  const sign = val >= 0 ? '+' : ''
  return `${sign}${val.toFixed(1)}%`
}

function trimHeadlineAtWord(title: string, maxLen: number): string {
  const clean = title.replace(/\s+/g, ' ').trim()
  if (clean.length <= maxLen) return clean
  const slice = clean.slice(0, maxLen)
  const lastSpace = slice.lastIndexOf(' ')
  const cut = lastSpace > Math.floor(maxLen * 0.55) ? slice.slice(0, lastSpace) : slice
  return `${cut.replace(/[,:;–—-]+$/, '').trim()}...`
}

export function computeDeterministicSentiment(
  input: NarrativeInputMetrics,
  lang: LanguageCode,
): NarrativeSentimentResult {
  const priceComponent = Math.max(-32, Math.min(32, input.avgChange24hPct * 3.8))
  const fundingComponent =
    input.avgFundingRate !== null
      ? Math.max(-10, Math.min(10, input.avgFundingRate * 25_000))
      : 0
  const newsComponent = headlineSentimentDelta(input.news)

  const sentimentScore = clampScore(50 + priceComponent + fundingComponent + newsComponent)
  const sentimentDirection = scoreToDirection(sentimentScore)

  const sortedByMove = [...input.tokens].sort(
    (a, b) => Math.abs(b.change24hPct) - Math.abs(a.change24hPct),
  )
  const leader = sortedByMove[0]
  const topHeadline = input.news[0]

  let driver: string
  if (lang === 'id') {
    const tone =
      sentimentDirection === 'BULL'
        ? 'menguat'
        : sentimentDirection === 'BEAR'
          ? 'melemah'
          : 'stabil'
    if (leader && topHeadline) {
      const shortHeadline = trimHeadlineAtWord(topHeadline.title, 46)
      driver = `${leader.symbol} ${tone} ${formatSignedPct(leader.change24hPct)} · ${shortHeadline}`
    } else if (leader) {
      const fundingNote =
        input.avgFundingRate !== null
          ? `, funding ${(input.avgFundingRate * 100).toFixed(3)}%`
          : ''
      driver = `${leader.symbol} memimpin ${tone} ${formatSignedPct(leader.change24hPct)}${fundingNote}`
    } else {
      driver = 'Data pasar langsung sedang disinkronkan dari OKX'
    }
  } else {
    const tone =
      sentimentDirection === 'BULL'
        ? 'leads gains'
        : sentimentDirection === 'BEAR'
          ? 'leads pullback'
          : 'holds flat'
    if (leader && topHeadline) {
      const shortHeadline = trimHeadlineAtWord(topHeadline.title, 48)
      driver = `${leader.symbol} ${formatSignedPct(leader.change24hPct)} (${tone}) · ${shortHeadline}`
    } else if (leader) {
      const fundingNote =
        input.avgFundingRate !== null
          ? `, funding ${(input.avgFundingRate * 100).toFixed(3)}%`
          : ''
      driver = `${leader.symbol} ${tone} ${formatSignedPct(leader.change24hPct)}${fundingNote}`
    } else {
      driver = 'Syncing live OKX swap metrics'
    }
  }

  return {
    sentimentScore,
    sentimentDirection,
    driver: sanitizeDriverText(driver),
  }
}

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
        return {
          source: 'groq',
          byNarrative: cached.byNarrative,
        }
      }

      const groqResult = await this.tryGroqScoring(inputs, lang)
      if (groqResult) {
        this.groqCache.set(lang, {
          fetchedAt: currentTime,
          byNarrative: groqResult,
        })
        return {
          source: 'groq',
          byNarrative: groqResult,
        }
      }
    }

    const byNarrative = new Map<NarrativeId, NarrativeSentimentResult>()
    for (const input of inputs) {
      byNarrative.set(input.definition.id, computeDeterministicSentiment(input, lang))
    }
    return {
      source: 'deterministic',
      byNarrative,
    }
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
            {
              role: 'user',
              content: JSON.stringify({ narratives: compactContext }),
            },
          ],
        }),
        signal: controller.signal,
      })

      if (!res.ok) return null

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>
      }
      const rawContent = data.choices?.[0]?.message?.content
      if (!rawContent) return null

      const parsed = JSON.parse(rawContent) as {
        narratives?: Array<{
          id?: string
          sentimentScore?: number
          driver?: string
        }>
      }
      if (!Array.isArray(parsed.narratives)) return null

      const byId = new Map<string, { sentimentScore?: number; driver?: string }>()
      for (const entry of parsed.narratives) {
        if (entry && typeof entry.id === 'string') {
          byId.set(entry.id, entry)
        }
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
