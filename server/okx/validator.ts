import { ALL_CATALOG_SYMBOLS } from '../../src/shared/catalog.ts'
import type { TradeExecuteRequest, TradeExecuteResponse } from '../../src/shared/types.ts'

export function okxTradeError(
  status: number,
  configured: boolean,
  action: string,
  symbol: string,
  error: string,
  message: string,
  instId?: string,
): { status: number; body: TradeExecuteResponse } {
  return { status, body: { ok: false, configured, action, symbol, instId, error, message } }
}

export function validateTradeExecuteRequest(params: {
  req: TradeExecuteRequest
  action: string
  symbol: string
  configured: boolean
  maxOrderUsd: number
}): { status: number; body: TradeExecuteResponse } | null {
  const { req, action, symbol, configured, maxOrderUsd } = params

  if (req?.confirmed !== true) {
    return okxTradeError(
      400,
      configured,
      action,
      symbol,
      'CONFIRMATION_REQUIRED',
      'Explicit on-glasses Confirm Gate approval (confirmed: true) is required.',
    )
  }
  if (action !== 'open_order' && action !== 'close_position' && action !== 'add_margin') {
    return okxTradeError(
      400,
      configured,
      action,
      symbol,
      'INVALID_ACTION',
      `Unsupported trade action "${action}". Only demo open_order, close_position, and add_margin are permitted.`,
    )
  }
  if (!ALL_CATALOG_SYMBOLS.includes(symbol)) {
    return okxTradeError(
      400,
      configured,
      action,
      symbol,
      'INVALID_SYMBOL',
      `Symbol "${symbol}" is not in Takyo's verified OKX SWAP catalog.`,
    )
  }

  if (action === 'open_order') {
    const notional = Number(req.notionalUsd)
    if (!Number.isFinite(notional) || notional <= 0) {
      return okxTradeError(400, configured, action, symbol, 'INVALID_NOTIONAL', 'notionalUsd must be a positive USD number.')
    }
    if (notional > maxOrderUsd) {
      return okxTradeError(
        400,
        configured,
        action,
        symbol,
        'MAX_ORDER_EXCEEDED',
        `Requested notional $${notional} exceeds TAKYO_MAX_ORDER_USD ($${maxOrderUsd}).`,
      )
    }
    if (req.side !== 'long' && req.side !== 'short') {
      return okxTradeError(400, configured, action, symbol, 'INVALID_SIDE', 'side must be "long" or "short".')
    }
  }

  if (action === 'close_position' && req.closePct !== 25 && req.closePct !== 50 && req.closePct !== 100) {
    return okxTradeError(400, configured, action, symbol, 'INVALID_CLOSE_PCT', 'closePct must be 25, 50, or 100.')
  }

  if (action === 'add_margin') {
    const amount = Number(req.amountUsd)
    if (!Number.isFinite(amount) || amount <= 0) {
      return okxTradeError(400, configured, action, symbol, 'INVALID_MARGIN_AMOUNT', 'amountUsd must be a positive USD number.')
    }
    if (amount > maxOrderUsd) {
      return okxTradeError(
        400,
        configured,
        action,
        symbol,
        'MAX_ORDER_EXCEEDED',
        `Requested margin $${amount} exceeds TAKYO_MAX_ORDER_USD ($${maxOrderUsd}).`,
      )
    }
  }

  return null
}
