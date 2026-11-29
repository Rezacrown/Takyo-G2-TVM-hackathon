import type { DemoPosition, OrderHistoryItem } from '../../src/shared/types.ts'
import type { OkxInstrumentSpec } from '../okx-public.ts'
import type { OkxOrderHistoryRow, OkxPositionRow } from './types.ts'

function decimalsFromStep(stepStr: string): number {
  const dot = stepStr.indexOf('.')
  if (dot < 0) return 0
  return stepStr.slice(dot + 1).replace(/0+$/, '').length
}

export function formatToStep(
  value: number,
  step: number,
  stepStr: string,
  mode: 'floor' | 'round' = 'floor',
): string {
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
}):
  | { ok: true; contractsStr: string; contractsNum: number; estimatedNotionalUsd: number }
  | { ok: false; error: string } {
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

export function parseIsoTimestamp(rawMs: string | undefined, fallbackMs: number): string {
  const parsed = rawMs ? Number.parseInt(rawMs, 10) : Number.NaN
  return new Date(Number.isFinite(parsed) ? parsed : fallbackMs).toISOString()
}

export function instIdToSymbol(instId: string): string {
  return instId.split('-')[0]?.toUpperCase() ?? instId
}

export function mapOkxPosition(row: OkxPositionRow, fallbackMs: number): DemoPosition | null {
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
    updatedAt: parseIsoTimestamp(row.uTime, fallbackMs),
  }
}

export function mapOkxOrderHistory(row: OkxOrderHistoryRow, fallbackMs: number): OrderHistoryItem {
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
    createdAt: parseIsoTimestamp(row.cTime, fallbackMs),
    updatedAt: parseIsoTimestamp(row.uTime ?? row.cTime, fallbackMs),
  }
}
