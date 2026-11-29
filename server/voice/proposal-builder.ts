import {
  ALL_CATALOG_SYMBOLS,
  DEFAULT_NOTIONAL_USD,
  NARRATIVE_CATALOG,
} from '../../src/shared/catalog.ts'
import type {
  NarrativeId,
  PriceAlertCondition,
  TradeProposal,
  VoiceIntentContext,
  VoiceIntentResponse,
} from '../../src/shared/types.ts'
import { SYMBOL_ALIASES } from './deterministic-parser.ts'
import { DEFAULT_SL_PCT, type ParsedToolCall } from './tools-schema.ts'

function fmtPriceCompact(p: number): string {
  if (p >= 100) return `$${p.toFixed(2)}`
  if (p >= 1) return `$${p.toFixed(3)}`
  return `$${p.toFixed(4)}`
}

export function voiceErrorResult(
  status: number,
  params: {
    configured: boolean
    source: 'groq' | 'deterministic'
    transcript: string
    error: string
    message: string
  },
): { status: number; body: VoiceIntentResponse } {
  return {
    status,
    body: { ok: false, ...params },
  }
}

export function buildValidatedVoiceResponse(params: {
  parsed: ParsedToolCall
  transcript: string
  source: 'groq' | 'deterministic'
  context: VoiceIntentContext
  configured: boolean
  maxOrderUsd: number
  livePrice: number | null
  resolvedSymbol: string
}): { status: number; body: VoiceIntentResponse } {
  const { parsed, transcript, source, context, configured, maxOrderUsd, livePrice, resolvedSymbol } = params

  if (parsed.tool === 'propose_open_order') {
    const side = parsed.args.side === 'short' ? 'short' : 'long'
    const notionalUsd = Number(
      parsed.args.notionalUsd ?? context.defaultNotionalUsd ?? DEFAULT_NOTIONAL_USD,
    )
    if (!Number.isFinite(notionalUsd) || notionalUsd <= 0) {
      return voiceErrorResult(400, {
        configured,
        source,
        transcript,
        error: 'INVALID_NOTIONAL',
        message: 'Order notional must be a positive USD number.',
      })
    }
    if (notionalUsd > maxOrderUsd) {
      return voiceErrorResult(400, {
        configured,
        source,
        transcript,
        error: 'MAX_ORDER_EXCEEDED',
        message: `Voice order $${notionalUsd} exceeds TAKYO_MAX_ORDER_USD ($${maxOrderUsd}).`,
      })
    }

    const slRaw = Number(parsed.args.stopLossPct)
    const stopLossPct = Number.isFinite(slRaw) && slRaw > 0 && slRaw < 50 ? slRaw : DEFAULT_SL_PCT
    const slPrice =
      livePrice !== null
        ? side === 'long'
          ? livePrice * (1 - stopLossPct / 100)
          : livePrice * (1 + stopLossPct / 100)
        : null

    const proposal: TradeProposal = {
      action: 'open_order',
      symbol: resolvedSymbol,
      side,
      notionalUsd: Math.round(notionalUsd),
      stopLossPct,
      estimatedPrice: livePrice ?? undefined,
      transcript,
      summaryLine: `${side.toUpperCase()} ${resolvedSymbol} $${Math.round(notionalUsd)} · ISOLATED MKT`,
      detailLine:
        livePrice !== null && slPrice !== null
          ? `EST ${fmtPriceCompact(livePrice)} | SL ${stopLossPct}% (${fmtPriceCompact(slPrice)})`
          : `VOICE: "${transcript.slice(0, 36)}"`,
    }

    return {
      status: 200,
      body: {
        ok: true,
        configured,
        source,
        transcript,
        tool: 'propose_open_order',
        proposal,
        message: `Ready on Confirm Gate: ${proposal.summaryLine}`,
      },
    }
  }

  if (parsed.tool === 'propose_close_position') {
    const rawPct = Number(parsed.args.closePct)
    const closePct: 25 | 50 | 100 = rawPct === 25 ? 25 : rawPct === 50 ? 50 : 100
    const proposal: TradeProposal = {
      action: 'close_position',
      symbol: resolvedSymbol,
      closePct,
      estimatedPrice: livePrice ?? undefined,
      transcript,
      summaryLine: `CLOSE ${closePct}% ${resolvedSymbol} · OKX DEMO`,
      detailLine: livePrice
        ? `MARKET CLOSE | EST ${fmtPriceCompact(livePrice)}`
        : `VOICE: "${transcript.slice(0, 36)}"`,
    }
    return {
      status: 200,
      body: {
        ok: true,
        configured,
        source,
        transcript,
        tool: 'propose_close_position',
        proposal,
        message: `Ready on Confirm Gate: ${proposal.summaryLine}`,
      },
    }
  }

  if (parsed.tool === 'propose_add_margin') {
    const amountUsd = Number(parsed.args.amountUsd ?? 500)
    if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
      return voiceErrorResult(400, {
        configured,
        source,
        transcript,
        error: 'INVALID_MARGIN_AMOUNT',
        message: 'Margin amount must be positive USD.',
      })
    }
    if (amountUsd > maxOrderUsd) {
      return voiceErrorResult(400, {
        configured,
        source,
        transcript,
        error: 'MAX_ORDER_EXCEEDED',
        message: `Voice margin $${amountUsd} exceeds TAKYO_MAX_ORDER_USD ($${maxOrderUsd}).`,
      })
    }

    const proposal: TradeProposal = {
      action: 'add_margin',
      symbol: resolvedSymbol,
      amountUsd: Math.round(amountUsd),
      estimatedPrice: livePrice ?? undefined,
      transcript,
      summaryLine: `ADD +$${Math.round(amountUsd)} MARGIN · ${resolvedSymbol}`,
      detailLine: `ISOLATED USDT MARGIN · VOICE INTENT`,
    }
    return {
      status: 200,
      body: {
        ok: true,
        configured,
        source,
        transcript,
        tool: 'propose_add_margin',
        proposal,
        message: `Ready on Confirm Gate: ${proposal.summaryLine}`,
      },
    }
  }

  // propose_price_alert
  const condition: PriceAlertCondition =
    parsed.args.condition === 'below'
      ? 'below'
      : parsed.args.condition === 'move_pct'
        ? 'move_pct'
        : 'above'
  const targetValue = Number(parsed.args.targetValue)
  if (!Number.isFinite(targetValue) || targetValue <= 0) {
    return voiceErrorResult(400, {
      configured,
      source,
      transcript,
      error: 'INVALID_ALERT_TARGET',
      message: 'Price alert targetValue must be positive.',
    })
  }

  const proposal: TradeProposal = {
    action: 'set_alert',
    symbol: resolvedSymbol,
    alertCondition: condition,
    alertTargetPrice: condition === 'move_pct' ? undefined : targetValue,
    alertMovePct: condition === 'move_pct' ? targetValue : undefined,
    estimatedPrice: livePrice ?? undefined,
    transcript,
    summaryLine:
      condition === 'move_pct'
        ? `SET ALERT ${resolvedSymbol} +/-${targetValue}%`
        : `SET ALERT ${resolvedSymbol} ${condition.toUpperCase()} ${fmtPriceCompact(targetValue)}`,
    detailLine: livePrice
      ? `LIVE ${fmtPriceCompact(livePrice)} | G2 INTERRUPT`
      : 'LIVE OKX PRICE MONITOR',
  }
  return {
    status: 200,
    body: {
      ok: true,
      configured,
      source,
      transcript,
      tool: 'propose_price_alert',
      proposal,
      message: `Ready on Confirm Gate: ${proposal.summaryLine}`,
    },
  }
}

export function resolveCatalogSymbol(raw: unknown, activeSymbol?: string): string | null {
  const upper = String(raw ?? activeSymbol ?? '')
    .toUpperCase()
    .trim()
  const symbol = SYMBOL_ALIASES[upper] ?? upper
  return ALL_CATALOG_SYMBOLS.includes(symbol) ? symbol : null
}

export function buildSwitchViewResponse(
  parsed: ParsedToolCall,
  transcript: string,
  source: 'groq' | 'deterministic',
  configured: boolean,
): { status: number; body: VoiceIntentResponse } {
  const view =
    parsed.args.view === 'session' || parsed.args.view === 'narrative'
      ? parsed.args.view
      : 'radar'
  const narrativeId =
    typeof parsed.args.narrativeId === 'string' &&
    NARRATIVE_CATALOG.some(n => n.id === parsed.args.narrativeId)
      ? (parsed.args.narrativeId as NarrativeId)
      : undefined
  return {
    status: 200,
    body: {
      ok: true,
      configured,
      source,
      transcript,
      tool: 'switch_g2_view',
      switchView: { view, narrativeId },
      message: `Switching G2 HUD to ${narrativeId ?? view}`,
    },
  }
}
