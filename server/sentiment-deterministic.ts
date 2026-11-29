import type {
  LanguageCode,
  NarrativeDefinition,
  NarrativeId,
  NewsItem,
  NewsSentimentSummary,
  SentimentDirection,
  TokenQuote,
} from '../src/shared/types.ts'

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

export function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)))
}

export function sanitizeDriverText(input: string): string {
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

  return { direction, bullishCount, bearishCount, neutralCount, totalCount: news.length }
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
  return `${val >= 0 ? '+' : ''}${val.toFixed(1)}%`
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
      driver = `${leader.symbol} ${tone} ${formatSignedPct(leader.change24hPct)} · ${trimHeadlineAtWord(topHeadline.title, 46)}`
    } else if (leader) {
      const fundingNote =
        input.avgFundingRate !== null ? `, funding ${(input.avgFundingRate * 100).toFixed(3)}%` : ''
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
      driver = `${leader.symbol} ${formatSignedPct(leader.change24hPct)} (${tone}) · ${trimHeadlineAtWord(topHeadline.title, 48)}`
    } else if (leader) {
      const fundingNote =
        input.avgFundingRate !== null ? `, funding ${(input.avgFundingRate * 100).toFixed(3)}%` : ''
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
