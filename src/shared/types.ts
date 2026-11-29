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
  triggeredAlerts: PriceAlert[]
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

export type PriceAlertCondition = 'above' | 'below' | 'move_pct'
export type PriceAlertStatus = 'armed' | 'triggered' | 'acknowledged'

export interface PriceAlert {
  id: string
  symbol: string
  instId: string
  condition: PriceAlertCondition
  targetPrice: number | null
  movePct: number | null
  baselinePrice: number
  upperTargetPrice: number | null
  lowerTargetPrice: number | null
  currentPrice: number | null
  distancePct: number | null
  status: PriceAlertStatus
  createdAt: string
  triggeredAt: string | null
  triggeredPrice: number | null
}

export interface CreateAlertRequest {
  symbol: string
  condition: PriceAlertCondition
  targetPrice?: number
  movePct?: number
}

export interface AlertsResponse {
  updatedAt: string
  alerts: PriceAlert[]
}

export type TradeActionKind = 'open_order' | 'close_position' | 'add_margin' | 'set_alert'

export interface TradeProposal {
  action: TradeActionKind
  symbol: string
  side?: 'long' | 'short'
  notionalUsd?: number
  stopLossPct?: number
  closePct?: 25 | 50 | 100
  amountUsd?: number
  alertCondition?: PriceAlertCondition
  alertTargetPrice?: number
  alertMovePct?: number
  estimatedPrice?: number
  transcript?: string
  summaryLine: string
  detailLine: string
}

export interface TradeExecuteRequest {
  confirmed: boolean
  action: 'open_order' | 'close_position' | 'add_margin'
  symbol: string
  side?: 'long' | 'short'
  notionalUsd?: number
  stopLossPct?: number
  closePct?: 25 | 50 | 100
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

export type VoiceIntentToolName =
  | 'propose_open_order'
  | 'propose_close_position'
  | 'propose_add_margin'
  | 'propose_price_alert'
  | 'switch_g2_view'

export interface VoiceIntentContext {
  activeNarrativeId?: NarrativeId
  activeSymbol?: string
  openPositions?: Array<{ symbol: string; side: 'long' | 'short'; notionalUsd: number }>
  defaultNotionalUsd?: number
  language?: LanguageCode
}

export interface VoiceIntentRequest {
  text?: string
  audioBase64?: string
  audioFormat?: 'pcm16' | 'webm' | 'wav'
  context?: VoiceIntentContext
}

export interface VoiceIntentResponse {
  ok: boolean
  configured: boolean
  source: 'groq' | 'deterministic'
  transcript: string
  tool?: VoiceIntentToolName
  proposal?: TradeProposal
  switchView?: {
    view: 'radar' | 'session' | 'narrative'
    narrativeId?: NarrativeId
  }
  message: string
  error?: string
}
