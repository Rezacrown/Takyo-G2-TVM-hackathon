export const OKX_BASE_URL = 'https://www.okx.com'

export const OKX_UNCONFIGURED_REASON =
  'Configure OKX_DEMO_API_KEY, OKX_DEMO_SECRET_KEY, and OKX_DEMO_PASSPHRASE env vars for live OKX V5 Demo trading'

export const ALLOWED_PRIVATE_PREFIXES = [
  '/api/v5/account/balance',
  '/api/v5/account/positions',
  '/api/v5/trade/orders-history',
  '/api/v5/trade/order',
  '/api/v5/trade/close-position',
  '/api/v5/account/position/margin-balance',
] as const

export interface OkxEnvelope<T> {
  code: string
  msg: string
  data: T[]
}

export interface OkxBalanceRow {
  totalEq?: string
  mgnRatio?: string
  uTime?: string
  details?: Array<{
    ccy?: string
    availBal?: string
    availEq?: string
    upl?: string
  }>
}

export interface OkxPositionRow {
  instId: string
  mgnMode: string
  posSide: string
  pos: string
  avgPx: string
  markPx: string
  upl: string
  uplRatio: string
  liqPx?: string
  lever?: string
  margin?: string
  notionalUsd?: string
  uTime?: string
}

export interface OkxOrderHistoryRow {
  ordId: string
  instId: string
  side: string
  posSide?: string
  ordType: string
  avgPx?: string
  px?: string
  accFillSz?: string
  sz?: string
  pnl?: string
  state: string
  reduceOnly?: string
  cTime?: string
  uTime?: string
}

export interface OkxOrderAckRow {
  ordId?: string
  sCode?: string
  sMsg?: string
}
