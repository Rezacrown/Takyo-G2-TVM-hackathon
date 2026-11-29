import { toOkxSwapInstId } from '../src/shared/catalog.ts'
import type {
  DemoAccountSummary,
  DemoPosition,
  HistoryResponse,
  SessionResponse,
  TradeExecuteRequest,
  TradeExecuteResponse,
} from '../src/shared/types.ts'
import { isOkxDemoConfigured, type ServerConfig } from './config.ts'
import type { OkxPublicClient } from './okx-public.ts'
import { OkxDemoSigner } from './okx/signer.ts'
import {
  computeOkxContractSize,
  formatToStep,
  mapOkxOrderHistory,
  mapOkxPosition,
} from './okx/sizing.ts'
import {
  OKX_UNCONFIGURED_REASON,
  type OkxBalanceRow,
  type OkxEnvelope,
  type OkxOrderAckRow,
  type OkxOrderHistoryRow,
  type OkxPositionRow,
} from './okx/types.ts'
import { okxTradeError, validateTradeExecuteRequest } from './okx/validator.ts'

export { computeOkxContractSize } from './okx/sizing.ts'

export class OkxDemoClient {
  private readonly config: ServerConfig
  private readonly okxPublic: OkxPublicClient
  private readonly signer: OkxDemoSigner
  private readonly now: () => number

  constructor(deps: {
    config: ServerConfig
    okxPublic: OkxPublicClient
    fetchFn?: typeof fetch
    now?: () => number
  }) {
    this.config = deps.config
    this.okxPublic = deps.okxPublic
    this.now = deps.now ?? (() => Date.now())
    this.signer = new OkxDemoSigner({
      config: deps.config,
      fetchFn: deps.fetchFn,
      now: this.now,
    })
  }

  async getSession(): Promise<SessionResponse> {
    const updatedAt = new Date(this.now()).toISOString()
    if (!isOkxDemoConfigured(this.config)) {
      return { configured: false, reason: OKX_UNCONFIGURED_REASON, updatedAt, account: null, positions: [] }
    }

    const [balancePayload, positionsPayload] = await Promise.all([
      this.signer.signedRequest<OkxBalanceRow>('GET', '/api/v5/account/balance'),
      this.signer.signedRequest<OkxPositionRow>('GET', '/api/v5/account/positions?instType=SWAP'),
    ])

    const balRow = balancePayload.data?.[0]
    const usdtDetail = balRow?.details?.find(d => d.ccy === 'USDT') ?? balRow?.details?.[0]
    const totalEquityUsd = Number.parseFloat(balRow?.totalEq ?? '0')
    const availableUsd = Number.parseFloat(usdtDetail?.availBal ?? usdtDetail?.availEq ?? '0')
    const rawMarginRatio = balRow?.mgnRatio ? Number.parseFloat(balRow.mgnRatio) : Number.NaN

    const nowMs = this.now()
    const positions: DemoPosition[] = (positionsPayload.data ?? [])
      .map(row => mapOkxPosition(row, nowMs))
      .filter((pos): pos is DemoPosition => pos !== null)

    const sumPosUpl = positions.reduce((sum, p) => sum + p.unrealizedPnlUsd, 0)
    const usdtUpl = Number.parseFloat(usdtDetail?.upl ?? '')
    const account: DemoAccountSummary = {
      totalEquityUsd: Number.isFinite(totalEquityUsd) ? totalEquityUsd : 0,
      availableUsd: Number.isFinite(availableUsd) ? availableUsd : 0,
      unrealizedPnlUsd: Number.isFinite(usdtUpl) ? usdtUpl : sumPosUpl,
      marginRatio: Number.isFinite(rawMarginRatio) ? rawMarginRatio : null,
    }
    return { configured: true, updatedAt, account, positions }
  }

  async getHistory(): Promise<HistoryResponse> {
    const updatedAt = new Date(this.now()).toISOString()
    if (!isOkxDemoConfigured(this.config)) {
      return { configured: false, reason: OKX_UNCONFIGURED_REASON, updatedAt, orders: [] }
    }
    const payload = await this.signer.signedRequest<OkxOrderHistoryRow>(
      'GET',
      '/api/v5/trade/orders-history?instType=SWAP&limit=25',
    )
    const nowMs = this.now()
    return { configured: true, updatedAt, orders: (payload.data ?? []).map(r => mapOkxOrderHistory(r, nowMs)) }
  }

  async executeConfirmedTrade(
    req: TradeExecuteRequest,
  ): Promise<{ status: number; body: TradeExecuteResponse }> {
    const action = String(req?.action ?? '')
    const symbol = String(req?.symbol ?? '').toUpperCase().trim()
    const configured = isOkxDemoConfigured(this.config)

    const validationError = validateTradeExecuteRequest({
      req,
      action,
      symbol,
      configured,
      maxOrderUsd: this.config.maxOrderUsd,
    })
    if (validationError) return validationError

    if (!configured) {
      return okxTradeError(503, false, action, symbol, 'OKX_DEMO_NOT_CONFIGURED', OKX_UNCONFIGURED_REASON)
    }

    const instId = toOkxSwapInstId(symbol)
    try {
      if (action === 'open_order') return await this.executeOpenOrder(instId, symbol, req)
      if (action === 'close_position') return await this.executeClosePosition(instId, symbol, req.closePct!)
      return await this.executeAddMargin(instId, symbol, Number(req.amountUsd))
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'OKX V5 Demo order execution failed'
      return okxTradeError(502, true, action, symbol, 'OKX_DEMO_EXECUTION_FAILED', msg, instId)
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
      return okxTradeError(503, true, 'open_order', symbol, 'INSTRUMENT_UNAVAILABLE', `Live OKX instrument spec or mark price unavailable for ${instId}.`, instId)
    }

    const sizing = computeOkxContractSize({
      notionalUsd: Number(req.notionalUsd),
      markPrice,
      spec,
      maxOrderUsd: this.config.maxOrderUsd,
    })
    if (!sizing.ok) {
      return okxTradeError(400, true, 'open_order', symbol, 'CONTRACT_SIZING_ERROR', sizing.error, instId)
    }

    const orderBody: Record<string, unknown> = {
      instId,
      tdMode: 'isolated',
      side: req.side === 'short' ? 'sell' : 'buy',
      ordType: 'market',
      sz: sizing.contractsStr,
    }
    if (typeof req.stopLossPct === 'number' && Number.isFinite(req.stopLossPct) && req.stopLossPct > 0 && req.stopLossPct < 50) {
      const rawSl = req.side === 'short' ? markPrice * (1 + req.stopLossPct / 100) : markPrice * (1 - req.stopLossPct / 100)
      orderBody.attachAlgoOrds = [{
        slTriggerPx: formatToStep(rawSl, spec.tickSz, spec.tickSzStr, 'round'),
        slOrdPx: '-1',
        slTriggerPxType: 'last',
      }]
    }

    let ack: OkxEnvelope<OkxOrderAckRow>
    try {
      ack = await this.signer.signedRequest<OkxOrderAckRow>('POST', '/api/v5/trade/order', orderBody)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      if (msg.includes('posSide') || msg.includes('51000')) {
        orderBody.posSide = req.side === 'short' ? 'short' : 'long'
        ack = await this.signer.signedRequest<OkxOrderAckRow>('POST', '/api/v5/trade/order', orderBody)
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
    const position = (await this.getSession()).positions.find(p => p.instId === instId)
    if (!position) {
      return okxTradeError(400, true, 'close_position', symbol, 'NO_OPEN_POSITION', `No open OKX Demo position found for ${symbol}.`, instId)
    }

    if (closePct === 100) {
      const body: Record<string, unknown> = { instId, mgnMode: position.mgnMode, autoCxl: true }
      if (position.posSide !== 'net') body.posSide = position.posSide
      await this.signer.signedRequest<Record<string, unknown>>('POST', '/api/v5/trade/close-position', body)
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

    const spec = await this.okxPublic.fetchInstrumentSpec(instId)
    const partial = position.contracts * (closePct / 100)
    const sz = spec ? formatToStep(Math.max(spec.minSz, partial), spec.lotSz, spec.lotSzStr, 'floor') : partial.toFixed(2)
    const body: Record<string, unknown> = {
      instId,
      tdMode: position.mgnMode,
      side: position.side === 'long' ? 'sell' : 'buy',
      ordType: 'market',
      sz,
      reduceOnly: true,
    }
    if (position.posSide !== 'net') body.posSide = position.posSide

    const ack = await this.signer.signedRequest<OkxOrderAckRow>('POST', '/api/v5/trade/order', body)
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
    const position = (await this.getSession()).positions.find(p => p.instId === instId)
    if (!position) {
      return okxTradeError(400, true, 'add_margin', symbol, 'NO_OPEN_POSITION', `No open OKX Demo position found for ${symbol}.`, instId)
    }
    if (position.mgnMode !== 'isolated') {
      return okxTradeError(400, true, 'add_margin', symbol, 'ISOLATED_MARGIN_REQUIRED', `Add margin requires an isolated-margin position (${symbol} is ${position.mgnMode}).`, instId)
    }
    await this.signer.signedRequest<Record<string, unknown>>('POST', '/api/v5/account/position/margin-balance', {
      instId,
      posSide: position.posSide,
      type: 'add',
      amt: String(amountUsd),
      ccy: 'USDT',
    })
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
}
