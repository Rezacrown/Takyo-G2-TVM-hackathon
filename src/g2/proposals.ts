import type {
  CreateAlertRequest,
  DemoPosition,
  TokenQuote,
  TradeExecuteRequest,
  TradeProposal,
} from '../shared/types.ts'
import {
  DEFAULT_ADD_MARGIN_USD,
  DEFAULT_ALERT_MOVE_PCT,
  DEFAULT_STOP_LOSS_PCT,
} from './types.ts'

function fmtCompact(p: number): string {
  return p >= 100 ? `$${p.toFixed(2)}` : p >= 1 ? `$${p.toFixed(3)}` : `$${p.toFixed(4)}`
}

export function buildOpenOrderProposal(
  token: TokenQuote,
  side: 'long' | 'short',
  notionalUsd: number,
): TradeProposal {
  const slPrice =
    side === 'long'
      ? token.price * (1 - DEFAULT_STOP_LOSS_PCT / 100)
      : token.price * (1 + DEFAULT_STOP_LOSS_PCT / 100)
  return {
    action: 'open_order',
    symbol: token.symbol,
    side,
    notionalUsd,
    stopLossPct: DEFAULT_STOP_LOSS_PCT,
    estimatedPrice: token.price,
    summaryLine: `${side.toUpperCase()} ${token.symbol} $${notionalUsd} · ISOLATED MKT`,
    detailLine: `EST ${fmtCompact(token.price)} | AUTO SL ${DEFAULT_STOP_LOSS_PCT}% (${fmtCompact(slPrice)})`,
  }
}

export function buildMoveAlertProposal(
  token: TokenQuote,
  movePct = DEFAULT_ALERT_MOVE_PCT,
): TradeProposal {
  return {
    action: 'set_alert',
    symbol: token.symbol,
    alertCondition: 'move_pct',
    alertMovePct: movePct,
    estimatedPrice: token.price,
    summaryLine: `SET ALERT ${token.symbol} +/-${movePct}%`,
    detailLine: `LIVE ${fmtCompact(token.price)} | G2 INTERRUPT`,
  }
}

export function buildPositionActionProposal(
  position: DemoPosition,
  actionIndex: number,
): TradeProposal {
  if (actionIndex === 0) {
    return {
      action: 'close_position',
      symbol: position.symbol,
      closePct: 50,
      estimatedPrice: position.markPrice,
      summaryLine: `CLOSE 50% ${position.symbol} (${position.side.toUpperCase()})`,
      detailLine: `REDUCE-ONLY MKT | EST $${position.markPrice.toFixed(2)}`,
    }
  }
  if (actionIndex === 1) {
    return {
      action: 'close_position',
      symbol: position.symbol,
      closePct: 100,
      estimatedPrice: position.markPrice,
      summaryLine: `CLOSE ALL ${position.symbol} (${position.side.toUpperCase()})`,
      detailLine: `FULL MARKET CLOSE | EST $${position.markPrice.toFixed(2)}`,
    }
  }
  return {
    action: 'add_margin',
    symbol: position.symbol,
    amountUsd: DEFAULT_ADD_MARGIN_USD,
    estimatedPrice: position.markPrice,
    summaryLine: `ADD +$${DEFAULT_ADD_MARGIN_USD} MARGIN · ${position.symbol}`,
    detailLine: `ISOLATED USDT MARGIN | ${position.leverage}x`,
  }
}

export function proposalToExecuteRequest(proposal: TradeProposal): TradeExecuteRequest | null {
  if (proposal.action === 'open_order') {
    return {
      confirmed: true,
      action: 'open_order',
      symbol: proposal.symbol,
      side: proposal.side,
      notionalUsd: proposal.notionalUsd,
      stopLossPct: proposal.stopLossPct,
    }
  }
  if (proposal.action === 'close_position') {
    return {
      confirmed: true,
      action: 'close_position',
      symbol: proposal.symbol,
      closePct: proposal.closePct,
    }
  }
  if (proposal.action === 'add_margin') {
    return {
      confirmed: true,
      action: 'add_margin',
      symbol: proposal.symbol,
      amountUsd: proposal.amountUsd,
    }
  }
  return null
}

export function proposalToAlertRequest(proposal: TradeProposal): CreateAlertRequest | null {
  if (proposal.action !== 'set_alert') return null
  const condition = proposal.alertCondition ?? 'move_pct'
  if (condition === 'move_pct') {
    return {
      symbol: proposal.symbol,
      condition,
      movePct: proposal.alertMovePct ?? DEFAULT_ALERT_MOVE_PCT,
    }
  }
  return {
    symbol: proposal.symbol,
    condition,
    targetPrice: proposal.alertTargetPrice,
  }
}
