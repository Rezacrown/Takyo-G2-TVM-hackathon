import { ALL_CATALOG_SYMBOLS, toOkxSwapInstId } from '../src/shared/catalog.ts'
import type { TokenQuote } from '../src/shared/types.ts'

const OKX_BASE_URL = 'https://www.okx.com'
const MARKET_CACHE_TTL_MS = 20_000
const HEALTH_CACHE_TTL_MS = 30_000
const INSTRUMENTS_CACHE_TTL_MS = 60 * 60 * 1000

interface OkxTickerRow {
  instId: string
  last: string
  open24h: string
  volCcy24h?: string
  vol24h?: string
  ts: string
}

interface OkxFundingRow {
  instId: string
  fundingRate: string
}

interface OkxInstrumentRow {
  instId: string
  ctVal: string
  lotSz: string
  minSz: string
  tickSz: string
}

export interface OkxInstrumentSpec {
  instId: string
  ctVal: number
  lotSz: number
  lotSzStr: string
  minSz: number
  tickSz: number
  tickSzStr: string
}

interface OkxEnvelope<T> {
  code: string
  msg: string
  data: T[]
}

export interface OkxPublicMarketSnapshot {
  quotesBySymbol: Map<string, TokenQuote>
  fetchedAt: number
}

export class OkxPublicClient {
  private readonly fetchFn: typeof fetch
  private readonly now: () => number
  private marketCache: OkxPublicMarketSnapshot | null = null
  private instrumentsCache: { specs: Map<string, OkxInstrumentSpec>; fetchedAt: number } | null = null
  private lastReachableCheck: { reachable: boolean; checkedAt: number } | null = null

  constructor(deps: { fetchFn?: typeof fetch; now?: () => number } = {}) {
    this.fetchFn = deps.fetchFn ?? fetch
    this.now = deps.now ?? (() => Date.now())
  }

  async checkPublicReachable(): Promise<boolean> {
    const currentTime = this.now()
    if (this.lastReachableCheck && currentTime - this.lastReachableCheck.checkedAt < HEALTH_CACHE_TTL_MS) {
      return this.lastReachableCheck.reachable
    }
    if (this.marketCache && currentTime - this.marketCache.fetchedAt < MARKET_CACHE_TTL_MS) {
      this.lastReachableCheck = { reachable: true, checkedAt: currentTime }
      return true
    }

    try {
      const res = await this.fetchWithTimeout(
        `${OKX_BASE_URL}/api/v5/market/tickers?instType=SWAP`,
        6_000,
      )
      if (!res.ok) {
        this.lastReachableCheck = { reachable: false, checkedAt: currentTime }
        return false
      }
      const payload = (await res.json()) as OkxEnvelope<OkxTickerRow>
      const reachable = payload.code === '0' && Array.isArray(payload.data) && payload.data.length > 0
      this.lastReachableCheck = { reachable, checkedAt: currentTime }
      return reachable
    } catch {
      this.lastReachableCheck = { reachable: false, checkedAt: currentTime }
      return false
    }
  }

  async fetchMarketSnapshot(symbols: readonly string[] = ALL_CATALOG_SYMBOLS): Promise<OkxPublicMarketSnapshot> {
    const currentTime = this.now()
    if (this.marketCache && currentTime - this.marketCache.fetchedAt < MARKET_CACHE_TTL_MS) {
      return this.marketCache
    }

    const tickerRes = await this.fetchWithTimeout(
      `${OKX_BASE_URL}/api/v5/market/tickers?instType=SWAP`,
      10_000,
    )
    if (!tickerRes.ok) {
      this.lastReachableCheck = { reachable: false, checkedAt: currentTime }
      throw new Error(`OKX public tickers HTTP ${tickerRes.status}`)
    }

    const tickerPayload = (await tickerRes.json()) as OkxEnvelope<OkxTickerRow>
    if (tickerPayload.code !== '0' || !Array.isArray(tickerPayload.data)) {
      this.lastReachableCheck = { reachable: false, checkedAt: currentTime }
      throw new Error(`OKX public tickers error: ${tickerPayload.msg || tickerPayload.code}`)
    }

    const tickerByInstId = new Map<string, OkxTickerRow>()
    for (const row of tickerPayload.data) {
      tickerByInstId.set(row.instId, row)
    }

    const fundingByInstId = await this.fetchFundingRates(symbols)
    const quotesBySymbol = new Map<string, TokenQuote>()

    for (const symbol of symbols) {
      const instId = toOkxSwapInstId(symbol)
      const row = tickerByInstId.get(instId)
      if (!row) continue

      const price = Number.parseFloat(row.last)
      const open24h = Number.parseFloat(row.open24h)
      if (!Number.isFinite(price) || price <= 0) continue

      const change24hPct =
        Number.isFinite(open24h) && open24h > 0 ? ((price - open24h) / open24h) * 100 : 0
      const rawVol = Number.parseFloat(row.volCcy24h ?? row.vol24h ?? '0')
      const volume24hUsd = Number.isFinite(rawVol) ? rawVol * price : 0
      const tsMs = Number.parseInt(row.ts, 10)
      const timestamp = Number.isFinite(tsMs) ? new Date(tsMs).toISOString() : new Date(currentTime).toISOString()

      quotesBySymbol.set(symbol, {
        symbol,
        instId,
        price,
        open24h: Number.isFinite(open24h) && open24h > 0 ? open24h : price,
        change24hPct,
        volume24hUsd,
        fundingRate: fundingByInstId.get(instId) ?? null,
        timestamp,
      })
    }

    if (quotesBySymbol.size === 0) {
      this.lastReachableCheck = { reachable: false, checkedAt: currentTime }
      throw new Error('OKX public tickers returned none of the catalog SWAP symbols')
    }

    this.lastReachableCheck = { reachable: true, checkedAt: currentTime }
    this.marketCache = {
      quotesBySymbol,
      fetchedAt: currentTime,
    }
    return this.marketCache
  }

  private async fetchFundingRates(symbols: readonly string[]): Promise<Map<string, number>> {
    const result = new Map<string, number>()
    const instIds = symbols.map(toOkxSwapInstId)
    const isRealNetwork = this.fetchFn === fetch
    const batchSize = 6

    for (let i = 0; i < instIds.length; i += batchSize) {
      if (isRealNetwork && i > 0) {
        await new Promise(resolve => setTimeout(resolve, 120))
      }
      const batch = instIds.slice(i, i + batchSize)
      await Promise.all(
        batch.map(async instId => {
          const url = `${OKX_BASE_URL}/api/v5/public/funding-rate?instId=${encodeURIComponent(instId)}`
          for (let attempt = 0; attempt < 2; attempt += 1) {
            try {
              const res = await this.fetchWithTimeout(url, 5_000)
              if (res.status === 429 && attempt === 0) {
                if (isRealNetwork) await new Promise(resolve => setTimeout(resolve, 250))
                continue
              }
              if (!res.ok) return
              const payload = (await res.json()) as OkxEnvelope<OkxFundingRow>
              const first = payload.code === '0' ? payload.data?.[0] : undefined
              if (!first) return
              const rate = Number.parseFloat(first.fundingRate)
              if (Number.isFinite(rate)) {
                result.set(instId, rate)
              }
              return
            } catch {
              return
            }
          }
        }),
      )
    }

    return result
  }

  async fetchInstrumentSpec(instId: string): Promise<OkxInstrumentSpec | null> {
    const currentTime = this.now()
    if (
      this.instrumentsCache &&
      currentTime - this.instrumentsCache.fetchedAt < INSTRUMENTS_CACHE_TTL_MS
    ) {
      return this.instrumentsCache.specs.get(instId) ?? null
    }

    const res = await this.fetchWithTimeout(
      `${OKX_BASE_URL}/api/v5/public/instruments?instType=SWAP`,
      10_000,
    )
    if (!res.ok) {
      throw new Error(`OKX instruments HTTP ${res.status}`)
    }
    const payload = (await res.json()) as OkxEnvelope<OkxInstrumentRow>
    if (payload.code !== '0' || !Array.isArray(payload.data)) {
      throw new Error(`OKX instruments error: ${payload.msg || payload.code}`)
    }

    const specs = new Map<string, OkxInstrumentSpec>()
    for (const row of payload.data) {
      const ctVal = Number.parseFloat(row.ctVal)
      const lotSz = Number.parseFloat(row.lotSz)
      const minSz = Number.parseFloat(row.minSz)
      const tickSz = Number.parseFloat(row.tickSz)
      if (
        Number.isFinite(ctVal) &&
        ctVal > 0 &&
        Number.isFinite(lotSz) &&
        lotSz > 0 &&
        Number.isFinite(minSz) &&
        minSz > 0
      ) {
        specs.set(row.instId, {
          instId: row.instId,
          ctVal,
          lotSz,
          lotSzStr: row.lotSz,
          minSz,
          tickSz: Number.isFinite(tickSz) && tickSz > 0 ? tickSz : 0.01,
          tickSzStr: row.tickSz || '0.01',
        })
      }
    }

    this.instrumentsCache = { specs, fetchedAt: currentTime }
    return specs.get(instId) ?? null
  }

  async fetchSymbolPrice(symbol: string): Promise<number | null> {
    const upper = symbol.toUpperCase()
    const currentTime = this.now()
    if (this.marketCache && currentTime - this.marketCache.fetchedAt < MARKET_CACHE_TTL_MS) {
      const cached = this.marketCache.quotesBySymbol.get(upper)
      if (cached) return cached.price
    }

    const snapshot = await this.fetchMarketSnapshot(ALL_CATALOG_SYMBOLS)
    return snapshot.quotesBySymbol.get(upper)?.price ?? null
  }

  private async fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      return await this.fetchFn(url, {
        headers: {
          accept: 'application/json',
          'x-simulated-trading': '1',
        },
        signal: controller.signal,
      })
    } finally {
      clearTimeout(timer)
    }
  }
}
