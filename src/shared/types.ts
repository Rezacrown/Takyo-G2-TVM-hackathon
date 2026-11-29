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
  maxOrderUsd: number
  rssCacheTimestamp: string | null
  rssHealthyFeeds: number
  rssFeedCount: number
}

export interface TraderPreferences {
  pinnedNarrativeIds: NarrativeId[]
  enabledTokensByNarrative: Record<NarrativeId, string[]>
  language: LanguageCode
  defaultNotionalUsd: number
}

export interface DemoAccountSummary {
  totalEquityUsd: number
  availableUsd: number
  unrealizedPnlUsd: number
  marginRatio: number | null
}

export interface DemoPosition {
  instId: string
  symbol: string
  side: 'long' | 'short'
  posSide: 'long' | 'short' | 'net'
  contracts: number
  notionalUsd: number
  entryPrice: number
  markPrice: number
  unrealizedPnlUsd: number
  unrealizedPnlPct: number
  liquidationPrice: number | null
  leverage: number
  marginUsd: number
  mgnMode: 'isolated' | 'cross'
  updatedAt: string
}

export interface SessionResponse {
  configured: boolean
  reason?: string
  updatedAt: string
  account: DemoAccountSummary | null
  positions: DemoPosition[]
  error?: string
}

export interface OrderHistoryItem {
  ordId: string
  instId: string
  symbol: string
  side: 'buy' | 'sell'
  posSide: string
  ordType: string
  fillPrice: number | null
  sizeContracts: number
  pnlUsd: number | null
  state: string
  reduceOnly: boolean
  createdAt: string
  updatedAt: string
}

export interface HistoryResponse {
  configured: boolean
  reason?: string
  updatedAt: string
  orders: OrderHistoryItem[]
  error?: string
}

export type TradeActionKind = 'open_order' | 'close_position' | 'add_margin'

export interface TradeProposal {
  action: TradeActionKind
  symbol: string
  side?: 'long' | 'short'
  notionalUsd?: number
  stopLossPct?: number
  closePct?: 50 | 100
  amountUsd?: number
  estimatedPrice?: number
  summaryLine: string
  detailLine: string
}

export interface TradeExecuteRequest {
  confirmed: boolean
  action: TradeActionKind
  symbol: string
  side?: 'long' | 'short'
  notionalUsd?: number
  stopLossPct?: number
  closePct?: 50 | 100
  amountUsd?: number
}

export interface TradeExecuteResponse {
  ok: boolean
  configured: boolean
  action: string
  symbol: string
  instId?: string
  ordId?: string
  executedContracts?: string
  estimatedPrice?: number
  message: string
  error?: string
  session?: SessionResponse
}
