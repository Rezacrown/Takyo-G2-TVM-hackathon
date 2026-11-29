export type NarrativeId =
  | 'ai-agents'
  | 'ton-l1'
  | 'depin'
  | 'gaming'
  | 'defi'
  | 'rwa'
  | 'layer-2'
  | 'memes'

export type SentimentDirection = 'BULL' | 'NEUTRAL' | 'BEAR'

export type LanguageCode = 'en' | 'id'

export type NotionalUsd = 100 | 250 | 500

export interface NarrativeDefinition {
  id: NarrativeId
  name: string
  shortName: string
  description: Record<LanguageCode, string>
  symbols: readonly string[]
  keywords: readonly string[]
}

export interface TokenQuote {
  symbol: string
  instId: string
  price: number
  open24h: number
  change24hPct: number
  volume24hUsd: number
  fundingRate: number | null
  timestamp: string
}

export interface NewsItem {
  id: string
  title: string
  link: string
  source: string
  publishedAt: string | null
  matchedNarratives: NarrativeId[]
  sentiment: SentimentDirection
}

export interface NewsSentimentSummary {
  direction: SentimentDirection
  bullishCount: number
  bearishCount: number
  neutralCount: number
  totalCount: number
}

export interface NarrativeSnapshot {
  id: NarrativeId
  name: string
  shortName: string
  description: string
  sentimentScore: number
  sentimentDirection: SentimentDirection
  driver: string
  avgChange24hPct: number
  avgFundingRate: number | null
  tokens: TokenQuote[]
  news: NewsItem[]
  newsSentiment: NewsSentimentSummary
}

export interface RadarResponse {
  lang: LanguageCode
  updatedAt: string
  sentimentSource: 'groq' | 'deterministic'
  rssCacheTimestamp: string | null
  rssHealthyFeeds: number
  rssFeedCount: number
  narratives: NarrativeSnapshot[]
}

export interface HealthResponse {
  ok: boolean
  service: 'takyo'
  timestamp: string
  okxPublicReachable: boolean
  groqConfigured: boolean
  okxDemoConfigured: boolean
  rssCacheTimestamp: string | null
  rssHealthyFeeds: number
  rssFeedCount: number
}

export interface TraderPreferences {
  pinnedNarrativeIds: NarrativeId[]
  enabledTokensByNarrative: Record<NarrativeId, string[]>
  language: LanguageCode
  defaultNotionalUsd: NotionalUsd
}
