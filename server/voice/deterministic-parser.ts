import {
  ALL_CATALOG_SYMBOLS,
  DEFAULT_NOTIONAL_USD,
  NARRATIVE_CATALOG,
} from '../../src/shared/catalog.ts'
import type {
  NarrativeId,
  PriceAlertCondition,
  VoiceIntentContext,
} from '../../src/shared/types.ts'
import { DEFAULT_SL_PCT, type ParsedToolCall } from './tools-schema.ts'

export const SYMBOL_ALIASES: Record<string, string> = {
  BITCOIN: 'BTC',
  SOLANA: 'SOL',
  TON: 'GRAM',
  TONCOIN: 'GRAM',
  TELEGRAM: 'GRAM',
  DOGECOIN: 'DOGE',
  SHIBA: 'SHIB',
  FILECOIN: 'FIL',
  LIVEPEER: 'LPT',
  CHAINLINK: 'LINK',
  AVALANCHE: 'AVAX',
  MAPLE: 'SYRUP',
  STELLAR: 'XLM',
  ARBITRUM: 'ARB',
  OPTIMISM: 'OP',
  LAYERZERO: 'ZRO',
  CURVE: 'CRV',
  INJECTIVE: 'INJ',
  ETHENA: 'ENA',
  IMMUTABLE: 'IMX',
  AXIE: 'AXS',
  SANDBOX: 'SAND',
  TREASURE: 'MAGIC',
}

function extractSymbolFromText(text: string, fallbackSymbol?: string): string | null {
  const upper = text.toUpperCase()
  const words = upper.split(/[^A-Z0-9]+/).filter(Boolean)

  for (const word of words) {
    if (ALL_CATALOG_SYMBOLS.includes(word)) return word
    const alias = SYMBOL_ALIASES[word]
    if (alias && ALL_CATALOG_SYMBOLS.includes(alias)) return alias
  }

  if (fallbackSymbol && ALL_CATALOG_SYMBOLS.includes(fallbackSymbol.toUpperCase())) {
    return fallbackSymbol.toUpperCase()
  }
  return null
}

function extractNumberAfter(text: string, regex: RegExp): number | null {
  const match = text.match(regex)
  if (!match?.[1]) return null
  const val = Number.parseFloat(match[1].replace(/,/g, ''))
  return Number.isFinite(val) && val > 0 ? val : null
}

function extractAmountUsd(text: string): number | null {
  const currencyMatch = text.match(
    /\$\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*(?:usd|usdt|dollars?|dolar)/i,
  )
  if (currencyMatch) {
    const raw = (currencyMatch[1] ?? currencyMatch[2] ?? '').replace(/,/g, '')
    const parsed = Number.parseFloat(raw)
    if (Number.isFinite(parsed) && parsed > 0) return parsed
  }
  const withoutSl = text.replace(/(?:stop\s*loss|sl)\s*\d+(?:\.\d+)?%?/gi, '')
  const plainMatch = withoutSl.match(/(?:^|\s)(\d+(?:\.\d+)?)(?!\s*%)(?:\s|$)/)
  if (plainMatch?.[1]) {
    const parsed = Number.parseFloat(plainMatch[1])
    if (Number.isFinite(parsed) && parsed > 0) return parsed
  }
  return null
}

function matchNarrativeIdFromText(text: string): NarrativeId | null {
  const lower = text.toLowerCase()
  for (const def of NARRATIVE_CATALOG) {
    if (lower.includes(def.name.toLowerCase()) || lower.includes(def.id.replace('-', ' '))) {
      return def.id
    }
  }
  if (/\bai\b/.test(lower)) return 'ai-agents'
  if (/\bton\b|\bgram\b/.test(lower)) return 'ton-l1'
  if (/\bl2\b|layer\s*2/.test(lower)) return 'layer-2'
  if (/\bmeme/.test(lower)) return 'memes'
  return null
}

export function parseDeterministicVoiceIntent(
  transcript: string,
  context: VoiceIntentContext,
): ParsedToolCall | null {
  const lower = transcript.toLowerCase().trim()
  if (!lower) return null

  const fallbackSymbol =
    context.activeSymbol ?? context.openPositions?.[0]?.symbol ?? 'NEAR'
  const defaultNotional = context.defaultNotionalUsd ?? DEFAULT_NOTIONAL_USD

  // 1. Switch view (session / radar / narrative)
  if (
    /\b(open|show|switch|go to|buka|lihat|tampilkan|pindah)\b/.test(lower) &&
    /\b(session|positions?|posisi|radar|home|narrative|narasi)\b/.test(lower)
  ) {
    if (/\b(session|positions?|posisi)\b/.test(lower)) {
      return { tool: 'switch_g2_view', args: { view: 'session' } }
    }
    const narrativeId = matchNarrativeIdFromText(lower)
    if (narrativeId) {
      return { tool: 'switch_g2_view', args: { view: 'narrative', narrativeId } }
    }
    return { tool: 'switch_g2_view', args: { view: 'radar' } }
  }

  // 2. Price Alert
  if (/\b(alert|alarm|ingatkan|kasih tahu|notif|notify)\b/.test(lower)) {
    const symbol = extractSymbolFromText(transcript, fallbackSymbol)
    if (!symbol) return null

    const pctMatch = lower.match(/(?:\+\/-|±|[+-])?\s*(\d+(?:\.\d+)?)\s*(?:%|percent|persen)/i)
    if (pctMatch?.[1]) {
      return {
        tool: 'propose_price_alert',
        args: { symbol, condition: 'move_pct', targetValue: Number.parseFloat(pctMatch[1]) },
      }
    }

    const isBelow = /\b(below|under|di bawah|kurang dari|turun ke)\b|</.test(lower)
    const condition: PriceAlertCondition = isBelow ? 'below' : 'above'
    const target =
      extractNumberAfter(lower, /(?:above|below|under|di atas|di bawah|at|ke|>|<|\$)\s*(\d+(?:\.\d+)?)/i) ??
      extractAmountUsd(transcript)
    if (!target) {
      return { tool: 'propose_price_alert', args: { symbol, condition: 'move_pct', targetValue: 3 } }
    }
    return { tool: 'propose_price_alert', args: { symbol, condition, targetValue: target } }
  }

  // 3. Add Margin
  if (/\b(margin)\b/.test(lower) && /\b(add|tambah|top\s*up|plus|\+)\b/.test(lower)) {
    const symbol = extractSymbolFromText(transcript, fallbackSymbol)
    if (!symbol) return null
    const amountUsd = extractAmountUsd(transcript) ?? 500
    return { tool: 'propose_add_margin', args: { symbol, amountUsd } }
  }

  // 4. Close Position
  if (/\b(close|tutup|cut|exit|likuidasi)\b/.test(lower)) {
    const symbol = extractSymbolFromText(transcript, fallbackSymbol)
    if (!symbol) return null
    let closePct: 25 | 50 | 100 = 100
    if (/\b(25\s*%|seperempat|quarter)\b/.test(lower)) closePct = 25
    else if (/\b(50\s*%|half|setengah|separuh)\b/.test(lower)) closePct = 50
    return { tool: 'propose_close_position', args: { symbol, closePct } }
  }

  // 5. Open Order (Long/Buy/Beli or Short/Sell/Jual)
  const isLong = /\b(long|buy|beli|masuk long)\b/.test(lower)
  const isShort = /\b(short|sell|jual|masuk short)\b/.test(lower)
  if (isLong || isShort) {
    const symbol = extractSymbolFromText(transcript, fallbackSymbol)
    if (!symbol) return null
    const notionalUsd = extractAmountUsd(transcript) ?? defaultNotional
    const slMatch = lower.match(/(?:stop\s*loss|sl)\s*(\d+(?:\.\d+)?)\s*%?/)
    const stopLossPct = slMatch?.[1] ? Number.parseFloat(slMatch[1]) : DEFAULT_SL_PCT
    return {
      tool: 'propose_open_order',
      args: { symbol, side: isShort && !isLong ? 'short' : 'long', notionalUsd, stopLossPct },
    }
  }

  return null
}
