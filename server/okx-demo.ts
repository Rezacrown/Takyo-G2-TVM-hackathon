import { createHmac } from 'node:crypto'
import { ALL_CATALOG_SYMBOLS, toOkxSwapInstId } from '../src/shared/catalog.ts'
import type {
  DemoAccountSummary,
  DemoPosition,
  HistoryResponse,
  OrderHistoryItem,
  SessionResponse,
  TradeExecuteRequest,
  TradeExecuteResponse,
} from '../src/shared/types.ts'
import { isOkxDemoConfigured, type ServerConfig } from './config.ts'
import type { OkxInstrumentSpec, OkxPublicClient } from './okx-public.ts'

const OKX_BASE_URL = 'https://www.okx.com'
const UNCONFIGURED_REASON =
  'Configure OKX_DEMO_API_KEY, OKX_DEMO_SECRET_KEY, and OKX_DEMO_PASSPHRASE env vars for live OKX V5 Demo trading'

const ALLOWED_PRIVATE_PREFIXES = [
  '/api/v5/account/balance',
  '/api/v5/account/positions',
  '/api/v5/trade/orders-history',
  '/api/v5/trade/order',
  '/api/v5/trade/close-position',
  '/api/v5/account/position/margin-balance',
] as const

interface OkxEnvelope<T> {
  code: string
  msg: string
  data: T[]
}

interface OkxBalanceRow {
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

interface OkxPositionRow {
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

interface OkxOrderHistoryRow {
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

interface OkxOrderAckRow {
  ordId?: string
  sCode?: string
  sMsg?: string
}

function decimalsFromStep(stepStr: string): number {
  const dot = stepStr.indexOf('.')
  if (dot < 0) return 0
  return stepStr.slice(dot + 1).replace(/0+$/, '').length
}

function formatToStep(value: number, step: number, stepStr: string, mode: 'floor' | 'round' = 'floor'): string {
  const factor = mode === 'floor' ? Math.floor(value / step + 1e-12) : Math.round(value / step)
  const stepped = factor * step
  const decimals = decimalsFromStep(stepStr)
  return stepped.toFixed(decimals)
}

export function computeOkxContractSize(params: {
  notionalUsd: number
  markPrice: number
  spec: OkxInstrumentSpec
  maxOrderUsd: number
}): { ok: true; contractsStr: string; contractsNum: number; estimatedNotionalUsd: number } | { ok: false; error: string } {
  const { notionalUsd, markPrice, spec, maxOrderUsd } = params
  if (!Number.isFinite(markPrice) || markPrice <= 0) {
    return { ok: false, error: 'Live mark price unavailable for contract sizing' }
  }

  const usdPerContract = markPrice * spec.ctVal
  const rawContracts = notionalUsd / usdPerContract
  const contractsStr = formatToStep(rawContracts, spec.lotSz, spec.lotSzStr, 'floor')
  const contractsNum = Number.parseFloat(contractsStr)

  if (contractsNum < spec.minSz) {
    const minNotional = spec.minSz * usdPerContract
    return {
      ok: false,
      error: `Notional $${notionalUsd} is below OKX minimum size for ${spec.instId} (min ${spec.minSz} ct ≈ $${minNotional.toFixed(2)})`,
    }
  }

  const estimatedNotionalUsd = contractsNum * usdPerContract
  if (estimatedNotionalUsd > maxOrderUsd) {
    return {
      ok: false,
      error: `Computed order size ($${estimatedNotionalUsd.toFixed(2)}) exceeds $${maxOrderUsd} safety cap`,
    }
  }

  return { ok: true, contractsStr, contractsNum, estimatedNotionalUsd }
}

function parseIsoTimestamp(rawMs: string | undefined, fallbackMs: number): string {
  const parsed = rawMs ? Number.parseInt(rawMs, 10) : Number.NaN
  return new Date(Number.isFinite(parsed) ? parsed : fallbackMs).toISOString()
}

function instIdToSymbol(instId: string): string {
  return instId.split('-')[0]?.toUpperCase() ?? instId
}

export class OkxDemoClient {
  private readonly config: ServerConfig
  private readonly okxPublic: OkxPublicClient
  private readonly fetchFn: typeof fetch
  private readonly now: () => number

  constructor(deps: {
    config: ServerConfig
    okxPublic: OkxPublicClient
    fetchFn?: typeof fetch
    now?: () => number
  }) {
    this.config = deps.config
    this.okxPublic = deps.okxPublic
    this.fetchFn = deps.fetchFn ?? fetch
    this.now = deps.now ?? (() => Date.now())
  }

  async getSession(): Promise<SessionResponse> {
    const updatedAt = new Date(this.now()).toISOString()
    if (!isOkxDemoConfigured(this.config)) {
      return {
        configured: false,
        reason: UNCONFIGURED_REASON,
        updatedAt,
        account: null,
        positions: [],
      }
    }

    const [balancePayload, positionsPayload] = await Promise.all([
      this.signedRequest<OkxBalanceRow>('GET', '/api/v5/account/balance'),
      this.signedRequest<OkxPositionRow>('GET', '/api/v5/account/positions?instType=SWAP'),
    ])

    const balRow = balancePayload.data?.[0]
    const usdtDetail = balRow?.details?.find(d => d.ccy === 'USDT') ?? balRow?.details?.[0]
    const totalEquityUsd = Number.parseFloat(balRow?.totalEq ?? '0')
    const availableUsd = Number.parseFloat(usdtDetail?.availBal ?? usdtDetail?.availEq ?? '0')
    const rawMarginRatio = balRow?.mgnRatio ? Number.parseFloat(balRow.mgnRatio) : Number.NaN

    const positions: DemoPosition[] = (positionsPayload.data ?? [])
      .map(row => this.mapPosition(row))
      .filter((pos): pos is DemoPosition => pos !== null)

    const sumPosUpl = positions.reduce((sum, p) => sum + p.unrealizedPnlUsd, 0)
    const usdtUpl = Number.parseFloat(usdtDetail?.upl ?? '')
    const unrealizedPnlUsd = Number.isFinite(usdtUpl) ? usdtUpl : sumPosUpl

    const account: DemoAccountSummary = {
      totalEquityUsd: Number.isFinite(totalEquityUsd) ? totalEquityUsd : 0,
      availableUsd: Number.isFinite(availableUsd) ? availableUsd : 0,
      unrealizedPnlUsd,
      marginRatio: Number.isFinite(rawMarginRatio) ? rawMarginRatio : null,
    }

    return {
      configured: true,
      updatedAt,
      account,
      positions,
    }
  }

  async getHistory(): Promise<HistoryResponse> {
    const updatedAt = new Date(this.now()).toISOString()
    if (!isOkxDemoConfigured(this.config)) {
      return {
        configured: false,
        reason: UNCONFIGURED_REASON,
        updatedAt,
        orders: [],
      }
    }

    const payload = await this.signedRequest<OkxOrderHistoryRow>(
      'GET',
      '/api/v5/trade/orders-history?instType=SWAP&limit=25',
    )

    const orders: OrderHistoryItem[] = (payload.data ?? []).map(row => {
      const avgPx = Number.parseFloat(row.avgPx || row.px || '')
      const sz = Number.parseFloat(row.accFillSz || row.sz || '0')
      const pnl = Number.parseFloat(row.pnl ?? '')
      return {
        ordId: row.ordId,
        instId: row.instId,
        symbol: instIdToSymbol(row.instId),
        side: row.side === 'sell' ? 'sell' : 'buy',
        posSide: row.posSide || 'net',
        ordType: row.ordType,
        fillPrice: Number.isFinite(avgPx) && avgPx > 0 ? avgPx : null,
        sizeContracts: Number.isFinite(sz) ? sz : 0,
        pnlUsd: Number.isFinite(pnl) ? pnl : null,
        state: row.state,
        reduceOnly: row.reduceOnly === 'true',
        createdAt: parseIsoTimestamp(row.cTime, this.now()),
        updatedAt: parseIsoTimestamp(row.uTime ?? row.cTime, this.now()),
      }
    })

    return {
      configured: true,
      updatedAt,
      orders,
    }
  }

  async executeConfirmedTrade(
    req: TradeExecuteRequest,
  ): Promise<{ status: number; body: TradeExecuteResponse }> {
    const action = String(req?.action ?? '')
    const symbol = String(req?.symbol ?? '').toUpperCase().trim()

    // 1. Mandatory Confirm Gate verification (always checked before credentials).
    if (req?.confirmed !== true) {
      return {
        status: 400,
        body: {
          ok: false,
          configured: isOkxDemoConfigured(this.config),
          action,
          symbol,
          error: 'CONFIRMATION_REQUIRED',
          message: 'Explicit on-glasses Confirm Gate approval (confirmed: true) is required.',
        },
      }
    }

    // 2. Strict action allowlist (withdrawals/transfers blocked by construction).
    if (action !== 'open_order' && action !== 'close_position' && action !== 'add_margin') {
      return {
        status: 400,
        body: {
          ok: false,
          configured: isOkxDemoConfigured(this.config),
          action,
          symbol,
          error: 'INVALID_ACTION',
          message: `Unsupported trade action "${action}". Only demo open_order, close_position, and add_margin are permitted.`,
        },
      }
    }

    // 3. Verified 31-symbol OKX SWAP catalog guard.
    if (!ALL_CATALOG_SYMBOLS.includes(symbol)) {
      return {
        status: 400,
        body: {
          ok: false,
          configured: isOkxDemoConfigured(this.config),
          action,
          symbol,
          error: 'INVALID_SYMBOL',
          message: `Symbol "${symbol}" is not in Takyo's verified OKX SWAP catalog.`,
        },
      }
    }

    // 4. Risk cap guard (TAKYO_MAX_ORDER_USD).
    if (action === 'open_order') {
      const notional = Number(req.notionalUsd)
      if (!Number.isFinite(notional) || notional <= 0) {
        return {
          status: 400,
          body: {
            ok: false,
            configured: isOkxDemoConfigured(this.config),
            action,
            symbol,
            error: 'INVALID_NOTIONAL',
            message: 'notionalUsd must be a positive USD number.',
          },
        }
      }
      if (notional > this.config.maxOrderUsd) {
        return {
          status: 400,
          body: {
            ok: false,
            configured: isOkxDemoConfigured(this.config),
            action,
            symbol,
            error: 'MAX_ORDER_EXCEEDED',
            message: `Requested notional $${notional} exceeds TAKYO_MAX_ORDER_USD ($${this.config.maxOrderUsd}).`,
          },
        }
      }
      if (req.side !== 'long' && req.side !== 'short') {
        return {
          status: 400,
          body: {
            ok: false,
            configured: isOkxDemoConfigured(this.config),
            action,
            symbol,
            error: 'INVALID_SIDE',
            message: 'side must be "long" or "short".',
          },
        }
      }
    }

    if (
      action === 'close_position' &&
      req.closePct !== 25 &&
      req.closePct !== 50 &&
      req.closePct !== 100
    ) {
      return {
        status: 400,
        body: {
          ok: false,
          configured: isOkxDemoConfigured(this.config),
          action,
          symbol,
          error: 'INVALID_CLOSE_PCT',
          message: 'closePct must be 25, 50, or 100.',
        },
      }
    }

    if (action === 'add_margin') {
      const amount = Number(req.amountUsd)
      if (!Number.isFinite(amount) || amount <= 0) {
        return {
          status: 400,
          body: {
            ok: false,
            configured: isOkxDemoConfigured(this.config),
            action,
            symbol,
            error: 'INVALID_MARGIN_AMOUNT',
            message: 'amountUsd must be a positive USD number.',
          },
        }
      }
      if (amount > this.config.maxOrderUsd) {
        return {
          status: 400,
          body: {
            ok: false,
            configured: isOkxDemoConfigured(this.config),
            action,
            symbol,
            error: 'MAX_ORDER_EXCEEDED',
            message: `Requested margin $${amount} exceeds TAKYO_MAX_ORDER_USD ($${this.config.maxOrderUsd}).`,
          },
        }
      }
    }

    // 5. Honest non-mock response if OKX_DEMO_* keys are unset.
    if (!isOkxDemoConfigured(this.config)) {
      return {
        status: 503,
        body: {
          ok: false,
          configured: false,
          action,
          symbol,
          error: 'OKX_DEMO_NOT_CONFIGURED',
          message: UNCONFIGURED_REASON,
        },
      }
    }

    const instId = toOkxSwapInstId(symbol)

    try {
      if (action === 'open_order') {
        return await this.executeOpenOrder(instId, symbol, req)
      }
      if (action === 'close_position') {
        return await this.executeClosePosition(instId, symbol, req.closePct!)
      }
      return await this.executeAddMargin(instId, symbol, Number(req.amountUsd))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'OKX V5 Demo order execution failed'
      return {
        status: 502,
        body: {
          ok: false,
          configured: true,
          action,
          symbol,
          instId,
          error: 'OKX_DEMO_EXECUTION_FAILED',
          message,
        },
      }
    }
  }

  private async executeOpenOrder(
    instId: string,
    symbol: string,
    req: TradeExecuteRequest,
  ): Promise<{ status: number; body: TradeExecuteResponse }> {
    const [spec, markPrice] = await Promise.all([
      this.okxPublic.fetchInstrumentSpec(instId),
      this.okxPublic.fetchSymbolPrice(symbol),
    ])

    if (!spec || !markPrice) {
      return {
        status: 503,
        body: {
          ok: false,
          configured: true,
          action: 'open_order',
          symbol,
          instId,
          error: 'INSTRUMENT_UNAVAILABLE',
          message: `Live OKX instrument spec or mark price unavailable for ${instId}.`,
        },
      }
    }

    const sizing = computeOkxContractSize({
      notionalUsd: Number(req.notionalUsd),
      markPrice,
      spec,
      maxOrderUsd: this.config.maxOrderUsd,
    })
    if (!sizing.ok) {
      return {
        status: 400,
        body: {
          ok: false,
          configured: true,
          action: 'open_order',
          symbol,
          instId,
          error: 'CONTRACT_SIZING_ERROR',
          message: sizing.error,
        },
      }
    }

    const side = req.side === 'short' ? 'sell' : 'buy'
    const orderBody: Record<string, unknown> = {
      instId,
      tdMode: 'isolated',
      side,
      ordType: 'market',
      sz: sizing.contractsStr,
    }

    if (typeof req.stopLossPct === 'number' && Number.isFinite(req.stopLossPct) && req.stopLossPct > 0 && req.stopLossPct < 50) {
      const rawSl =
        req.side === 'short'
          ? markPrice * (1 + req.stopLossPct / 100)
          : markPrice * (1 - req.stopLossPct / 100)
      const slTriggerPx = formatToStep(rawSl, spec.tickSz, spec.tickSzStr, 'round')
      orderBody.attachAlgoOrds = [
        {
          slTriggerPx,
          slOrdPx: '-1',
          slTriggerPxType: 'last',
        },
      ]
    }

    let ack: OkxEnvelope<OkxOrderAckRow>
    try {
      ack = await this.signedRequest<OkxOrderAckRow>('POST', '/api/v5/trade/order', orderBody)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      if (msg.includes('posSide') || msg.includes('51000')) {
        orderBody.posSide = req.side === 'short' ? 'short' : 'long'
        ack = await this.signedRequest<OkxOrderAckRow>('POST', '/api/v5/trade/order', orderBody)
      } else {
        throw err
      }
    }
    const first = ack.data?.[0]
    if (!first || (first.sCode && first.sCode !== '0')) {
      throw new Error(first?.sMsg || ack.msg || 'OKX Demo rejected order')
    }

    const session = await this.getSession().catch(() => undefined)
    return {
      status: 200,
      body: {
        ok: true,
        configured: true,
        action: 'open_order',
        symbol,
        instId,
        ordId: first.ordId,
        executedContracts: sizing.contractsStr,
        estimatedPrice: markPrice,
        message: `FILLED #${first.ordId ?? 'OKX'} · ${req.side?.toUpperCase()} ${symbol} ($${req.notionalUsd})`,
        session,
      },
    }
  }

  private async executeClosePosition(
    instId: string,
    symbol: string,
    closePct: 25 | 50 | 100,
  ): Promise<{ status: number; body: TradeExecuteResponse }> {
    const currentSession = await this.getSession()
    const position = currentSession.positions.find(p => p.instId === instId)
    if (!position) {
      return {
        status: 400,
        body: {
          ok: false,
          configured: true,
          action: 'close_position',
          symbol,
          instId,
          error: 'NO_OPEN_POSITION',
          message: `No open OKX Demo position found for ${symbol}.`,
        },
      }
    }

    if (closePct === 100) {
      const body: Record<string, unknown> = {
        instId,
        mgnMode: position.mgnMode,
        autoCxl: true,
      }
      if (position.posSide !== 'net') {
        body.posSide = position.posSide
      }
      await this.signedRequest<Record<string, unknown>>('POST', '/api/v5/trade/close-position', body)
      const session = await this.getSession().catch(() => undefined)
      return {
        status: 200,
        body: {
          ok: true,
          configured: true,
          action: 'close_position',
          symbol,
          instId,
          executedContracts: String(position.contracts),
          estimatedPrice: position.markPrice,
          message: `CLOSED 100% ${symbol} (${position.side.toUpperCase()})`,
          session,
        },
      }
    }

    // Partial close (25% or 50%) via reduce-only market order aligned to live lotSz
    const spec = await this.okxPublic.fetchInstrumentSpec(instId)
    const partialContracts = position.contracts * (closePct / 100)
    const sz = spec
      ? formatToStep(Math.max(spec.minSz, partialContracts), spec.lotSz, spec.lotSzStr, 'floor')
      : partialContracts.toFixed(2)

    const body: Record<string, unknown> = {
      instId,
      tdMode: position.mgnMode,
      side: position.side === 'long' ? 'sell' : 'buy',
      ordType: 'market',
      sz,
      reduceOnly: true,
    }
    if (position.posSide !== 'net') {
      body.posSide = position.posSide
    }

    const ack = await this.signedRequest<OkxOrderAckRow>('POST', '/api/v5/trade/order', body)
    const first = ack.data?.[0]
    if (!first || (first.sCode && first.sCode !== '0')) {
      throw new Error(first?.sMsg || ack.msg || 'OKX Demo rejected reduce-only close')
    }

    const session = await this.getSession().catch(() => undefined)
    return {
      status: 200,
      body: {
        ok: true,
        configured: true,
        action: 'close_position',
        symbol,
        instId,
        ordId: first.ordId,
        executedContracts: sz,
        estimatedPrice: position.markPrice,
        message: `CLOSED ${closePct}% ${symbol} #${first.ordId ?? 'OKX'}`,
        session,
      },
    }
  }

  private async executeAddMargin(
    instId: string,
    symbol: string,
    amountUsd: number,
  ): Promise<{ status: number; body: TradeExecuteResponse }> {
    const currentSession = await this.getSession()
    const position = currentSession.positions.find(p => p.instId === instId)
    if (!position) {
      return {
        status: 400,
        body: {
          ok: false,
          configured: true,
          action: 'add_margin',
          symbol,
          instId,
          error: 'NO_OPEN_POSITION',
          message: `No open OKX Demo position found for ${symbol}.`,
        },
      }
    }

    if (position.mgnMode !== 'isolated') {
      return {
        status: 400,
        body: {
          ok: false,
          configured: true,
          action: 'add_margin',
          symbol,
          instId,
          error: 'ISOLATED_MARGIN_REQUIRED',
          message: `Add margin requires an isolated-margin position (${symbol} is ${position.mgnMode}).`,
        },
      }
    }

    const body: Record<string, unknown> = {
      instId,
      posSide: position.posSide,
      type: 'add',
      amt: String(amountUsd),
      ccy: 'USDT',
    }

    await this.signedRequest<Record<string, unknown>>(
      'POST',
      '/api/v5/account/position/margin-balance',
      body,
    )

    const session = await this.getSession().catch(() => undefined)
    return {
      status: 200,
      body: {
        ok: true,
        configured: true,
        action: 'add_margin',
        symbol,
        instId,
        message: `ADDED +$${amountUsd} MARGIN TO ${symbol}`,
        session,
      },
    }
  }

  private mapPosition(row: OkxPositionRow): DemoPosition | null {
    const rawPos = Number.parseFloat(row.pos)
    if (!Number.isFinite(rawPos) || rawPos === 0) return null

    const posSide: 'long' | 'short' | 'net' =
      row.posSide === 'long' || row.posSide === 'short' ? row.posSide : 'net'
    const side: 'long' | 'short' =
      posSide === 'short' ? 'short' : posSide === 'long' ? 'long' : rawPos < 0 ? 'short' : 'long'
    const contracts = Math.abs(rawPos)
    const entryPrice = Number.parseFloat(row.avgPx || '0')
    const markPrice = Number.parseFloat(row.markPx || row.avgPx || '0')
    const unrealizedPnlUsd = Number.parseFloat(row.upl || '0')
    const uplRatio = Number.parseFloat(row.uplRatio || '0')
    const liqPx = Number.parseFloat(row.liqPx || '')
    const leverage = Number.parseFloat(row.lever || '1')
    const marginUsd = Number.parseFloat(row.margin ?? '')
    const parsedNotional = Number.parseFloat(row.notionalUsd ?? '')

    return {
      instId: row.instId,
      symbol: instIdToSymbol(row.instId),
      side,
      posSide,
      contracts,
      notionalUsd:
        Number.isFinite(parsedNotional) && parsedNotional > 0
          ? Math.abs(parsedNotional)
          : contracts * markPrice,
      entryPrice: Number.isFinite(entryPrice) ? entryPrice : 0,
      markPrice: Number.isFinite(markPrice) ? markPrice : 0,
      unrealizedPnlUsd: Number.isFinite(unrealizedPnlUsd) ? unrealizedPnlUsd : 0,
      unrealizedPnlPct: Number.isFinite(uplRatio) ? uplRatio * 100 : 0,
      liquidationPrice: Number.isFinite(liqPx) && liqPx > 0 ? liqPx : null,
      leverage: Number.isFinite(leverage) && leverage > 0 ? leverage : 1,
      marginUsd: Number.isFinite(marginUsd) ? marginUsd : 0,
      mgnMode: row.mgnMode === 'cross' ? 'cross' : 'isolated',
      updatedAt: parseIsoTimestamp(row.uTime, this.now()),
    }
  }

  private async signedRequest<T>(
    method: 'GET' | 'POST',
    requestPath: string,
    body?: Record<string, unknown>,
  ): Promise<OkxEnvelope<T>> {
    const allowed = ALLOWED_PRIVATE_PREFIXES.some(prefix => requestPath.startsWith(prefix))
    if (!allowed) {
      throw new Error(`Blocked non-allowlisted OKX private path: ${requestPath}`)
    }

    const apiKey = this.config.okxDemoApiKey
    const secretKey = this.config.okxDemoSecretKey
    const passphrase = this.config.okxDemoPassphrase
    if (!apiKey || !secretKey || !passphrase) {
      throw new Error(UNCONFIGURED_REASON)
    }

    const timestamp = new Date(this.now()).toISOString()
    const bodyStr = body ? JSON.stringify(body) : ''
    const prehash = `${timestamp}${method}${requestPath}${bodyStr}`
    const sign = createHmac('sha256', secretKey).update(prehash).digest('base64')

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10_000)

    try {
      const res = await this.fetchFn(`${OKX_BASE_URL}${requestPath}`, {
        method,
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'OK-ACCESS-KEY': apiKey,
          'OK-ACCESS-SIGN': sign,
          'OK-ACCESS-TIMESTAMP': timestamp,
          'OK-ACCESS-PASSPHRASE': passphrase,
          // Mandatory Demo Trading header — NEVER allow live/mainnet execution.
          'x-simulated-trading': '1',
        },
        body: method === 'POST' ? bodyStr : undefined,
        signal: controller.signal,
      })

      if (!res.ok) {
        throw new Error(`OKX Demo API HTTP ${res.status}`)
      }
      const payload = (await res.json()) as OkxEnvelope<T>
      if (payload.code !== '0') {
        const firstRow = payload.data?.[0] as { sCode?: string; sMsg?: string } | undefined
        const detailCode = firstRow?.sCode || payload.code
        const detailMsg = (firstRow?.sMsg || payload.msg || 'Request rejected').trim()
        const modeHint =
          detailCode === '51010'
            ? ' — Switch OKX Demo Account Mode from Spot to Futures / Single-currency margin in OKX Demo Trading → Settings → Account mode.'
            : ''
        throw new Error(`OKX Demo API error ${detailCode}: ${detailMsg}${modeHint}`)
      }
      return payload
    } finally {
      clearTimeout(timer)
    }
  }
}
