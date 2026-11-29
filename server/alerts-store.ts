import { randomUUID } from 'node:crypto'
import { ALL_CATALOG_SYMBOLS, toOkxSwapInstId } from '../src/shared/catalog.ts'
import type {
  AlertsResponse,
  CreateAlertRequest,
  PriceAlert,
  TokenQuote,
} from '../src/shared/types.ts'
import type { OkxPublicClient } from './okx-public.ts'

export class AlertsStore {
  private readonly alerts = new Map<string, PriceAlert>()
  private readonly okxPublic: OkxPublicClient
  private readonly now: () => number

  constructor(deps: { okxPublic: OkxPublicClient; now?: () => number }) {
    this.okxPublic = deps.okxPublic
    this.now = deps.now ?? (() => Date.now())
  }

  async createAlert(
    req: CreateAlertRequest,
  ): Promise<{ ok: true; alert: PriceAlert } | { ok: false; status: number; error: string; message: string }> {
    const symbol = String(req?.symbol ?? '').toUpperCase().trim()
    if (!ALL_CATALOG_SYMBOLS.includes(symbol)) {
      return {
        ok: false,
        status: 400,
        error: 'INVALID_SYMBOL',
        message: `Symbol "${symbol}" is not in Takyo's verified 31-symbol OKX catalog.`,
      }
    }

    const condition = req?.condition
    if (condition !== 'above' && condition !== 'below' && condition !== 'move_pct') {
      return {
        ok: false,
        status: 400,
        error: 'INVALID_CONDITION',
        message: 'condition must be "above", "below", or "move_pct".',
      }
    }

    let livePrice: number | null = null
    try {
      livePrice = await this.okxPublic.fetchSymbolPrice(symbol)
    } catch {
      livePrice = null
    }
    if (!livePrice || !Number.isFinite(livePrice) || livePrice <= 0) {
      return {
        ok: false,
        status: 503,
        error: 'LIVE_PRICE_UNAVAILABLE',
        message: `Unable to fetch live OKX price for ${symbol} to arm alert.`,
      }
    }

    let targetPrice: number | null = null
    let movePct: number | null = null
    let upperTargetPrice: number | null = null
    let lowerTargetPrice: number | null = null

    if (condition === 'above' || condition === 'below') {
      const parsedTarget = Number(req.targetPrice)
      if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
        return {
          ok: false,
          status: 400,
          error: 'INVALID_TARGET_PRICE',
          message: 'targetPrice must be a positive number for above/below alerts.',
        }
      }
      targetPrice = parsedTarget
      if (condition === 'above') upperTargetPrice = parsedTarget
      if (condition === 'below') lowerTargetPrice = parsedTarget
    } else {
      const parsedPct = Number(req.movePct)
      if (!Number.isFinite(parsedPct) || parsedPct <= 0 || parsedPct > 50) {
        return {
          ok: false,
          status: 400,
          error: 'INVALID_MOVE_PCT',
          message: 'movePct must be between 0.1 and 50 for move_pct alerts.',
        }
      }
      movePct = parsedPct
      upperTargetPrice = Number((livePrice * (1 + parsedPct / 100)).toPrecision(6))
      lowerTargetPrice = Number((livePrice * (1 - parsedPct / 100)).toPrecision(6))
    }

    const id = `al_${randomUUID().slice(0, 8)}`
    const createdAt = new Date(this.now()).toISOString()

    const alert: PriceAlert = {
      id,
      symbol,
      instId: toOkxSwapInstId(symbol),
      condition,
      targetPrice,
      movePct,
      baselinePrice: livePrice,
      upperTargetPrice,
      lowerTargetPrice,
      currentPrice: livePrice,
      distancePct: this.computeDistancePct(condition, livePrice, upperTargetPrice, lowerTargetPrice),
      status: 'armed',
      createdAt,
      triggeredAt: null,
      triggeredPrice: null,
    }

    this.alerts.set(id, alert)
    return { ok: true, alert }
  }

  evaluateAgainstQuotes(quotesBySymbol: ReadonlyMap<string, TokenQuote>): PriceAlert[] {
    const nowIso = new Date(this.now()).toISOString()
    const triggered: PriceAlert[] = []

    for (const alert of this.alerts.values()) {
      const quote = quotesBySymbol.get(alert.symbol)
      if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) continue

      const livePrice = quote.price
      alert.currentPrice = livePrice
      alert.distancePct = this.computeDistancePct(
        alert.condition,
        livePrice,
        alert.upperTargetPrice,
        alert.lowerTargetPrice,
      )

      if (alert.status === 'armed') {
        const hitUpper =
          alert.upperTargetPrice !== null && livePrice >= alert.upperTargetPrice
        const hitLower =
          alert.lowerTargetPrice !== null && livePrice <= alert.lowerTargetPrice

        if (
          (alert.condition === 'above' && hitUpper) ||
          (alert.condition === 'below' && hitLower) ||
          (alert.condition === 'move_pct' && (hitUpper || hitLower))
        ) {
          alert.status = 'triggered'
          alert.triggeredAt = nowIso
          alert.triggeredPrice = livePrice
        }
      }

      if (alert.status === 'triggered') {
        triggered.push({ ...alert })
      }
    }

    return triggered
  }

  getTriggeredAlerts(): PriceAlert[] {
    return [...this.alerts.values()]
      .filter(a => a.status === 'triggered')
      .map(a => ({ ...a }))
  }

  async listAlerts(): Promise<AlertsResponse> {
    if (this.alerts.size > 0) {
      const symbols = [...new Set([...this.alerts.values()].map(a => a.symbol))]
      try {
        const snapshot = await this.okxPublic.fetchMarketSnapshot(symbols)
        this.evaluateAgainstQuotes(snapshot.quotesBySymbol)
      } catch {
        // Keep last evaluated prices if live refresh momentarily fails.
      }
    }

    const alerts = [...this.alerts.values()]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(a => ({ ...a }))

    return {
      updatedAt: new Date(this.now()).toISOString(),
      alerts,
    }
  }

  acknowledgeAlert(id: string): PriceAlert | null {
    const existing = this.alerts.get(id)
    if (!existing) return null
    existing.status = 'acknowledged'
    return { ...existing }
  }

  deleteAlert(id: string): boolean {
    return this.alerts.delete(id)
  }

  private computeDistancePct(
    condition: PriceAlert['condition'],
    livePrice: number,
    upper: number | null,
    lower: number | null,
  ): number | null {
    if (livePrice <= 0) return null
    if (condition === 'above' && upper !== null) {
      return ((upper - livePrice) / livePrice) * 100
    }
    if (condition === 'below' && lower !== null) {
      return ((lower - livePrice) / livePrice) * 100
    }
    if (condition === 'move_pct' && upper !== null && lower !== null) {
      const distUp = Math.abs((upper - livePrice) / livePrice) * 100
      const distDown = Math.abs((livePrice - lower) / livePrice) * 100
      return Math.min(distUp, distDown)
    }
    return null
  }
}
