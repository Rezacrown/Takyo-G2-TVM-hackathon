import {
  ALL_CATALOG_SYMBOLS,
  DEFAULT_NOTIONAL_USD,
  NARRATIVE_CATALOG,
} from '../src/shared/catalog.ts'
import type {
  NarrativeId,
  PriceAlertCondition,
  TradeProposal,
  VoiceIntentContext,
  VoiceIntentRequest,
  VoiceIntentResponse,
  VoiceIntentToolName,
} from '../src/shared/types.ts'
import { DEFAULT_GROQ_LLM_MODEL, type ServerConfig } from './config.ts'
import type { OkxPublicClient } from './okx-public.ts'

const GROQ_WHISPER_URL = 'https://api.groq.com/openai/v1/audio/transcriptions'
const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions'
const GROQ_WHISPER_MODEL = 'whisper-large-v3-turbo'
const DEFAULT_SL_PCT = 3

const WHISPER_DOMAIN_PROMPT = [
  'Crypto trading Voice Intent phrases in English and Bahasa Indonesia.',
  'Tokens:',
  ALL_CATALOG_SYMBOLS.join(', '),
  'Terms: long, short, buy, sell, beli, jual, close, tutup, setengah, semua, add margin, tambah margin, alert, ingatkan, stop loss, trading session, narrative radar.',
].join(' ')

const VOICE_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'propose_open_order',
      description: 'Propose opening an isolated-margin OKX Demo perpetual swap position (routes to Confirm Gate, never executes directly).',
      parameters: {
        type: 'object',
        properties: {
          symbol: { type: 'string', description: 'Ticker symbol from catalog (e.g. NEAR, SOL, GRAM, BTC).' },
          side: { type: 'string', enum: ['long', 'short'] },
          notionalUsd: { type: 'number', description: 'Order size in USD.' },
          stopLossPct: { type: 'number', description: 'Optional stop-loss percentage (default 3).' },
        },
        required: ['symbol', 'side', 'notionalUsd'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'propose_close_position',
      description: 'Propose closing 25%, 50%, or 100% of an open OKX Demo position.',
      parameters: {
        type: 'object',
        properties: {
          symbol: { type: 'string' },
          closePct: { type: 'number', enum: [25, 50, 100] },
        },
        required: ['symbol', 'closePct'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'propose_add_margin',
      description: 'Propose adding isolated USDT margin to an open OKX Demo position.',
      parameters: {
        type: 'object',
        properties: {
          symbol: { type: 'string' },
          amountUsd: { type: 'number' },
        },
        required: ['symbol', 'amountUsd'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'propose_price_alert',
      description: 'Propose arming a live Price Alert on a symbol (above price, below price, or +/- percent move).',
      parameters: {
        type: 'object',
        properties: {
          symbol: { type: 'string' },
          condition: { type: 'string', enum: ['above', 'below', 'move_pct'] },
          targetValue: { type: 'number', description: 'Target USD price (for above/below) or percentage (for move_pct).' },
        },
        required: ['symbol', 'condition', 'targetValue'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'switch_g2_view',
      description: 'Switch the Even G2 HUD screen to radar, trading session, or a specific Narrative.',
      parameters: {
        type: 'object',
        properties: {
          view: { type: 'string', enum: ['radar', 'session', 'narrative'] },
          narrativeId: {
            type: 'string',
            enum: NARRATIVE_CATALOG.map(n => n.id),
          },
        },
        required: ['view'],
      },
    },
  },
] as const

/**
 * Prepends a valid 44-byte RIFF/WAVE header onto raw 16-bit little-endian PCM bytes in memory.
 */
export function wrapPcm16ToWav(
  pcmBytes: Uint8Array,
  sampleRate = 16_000,
  numChannels = 1,
): Uint8Array {
  const bitsPerSample = 16
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8)
  const blockAlign = numChannels * (bitsPerSample / 8)
  const dataSize = pcmBytes.byteLength
  const out = new Uint8Array(44 + dataSize)
  const view = new DataView(out.buffer)

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      out[offset + i] = str.charCodeAt(i)
    }
  }

  writeAscii(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeAscii(8, 'WAVE')
  writeAscii(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM fmt chunk length
  view.setUint16(20, 1, true) // Linear PCM format
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, byteRate, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bitsPerSample, true)
  writeAscii(36, 'data')
  view.setUint32(40, dataSize, true)
  out.set(pcmBytes, 44)

  return out
}

const SYMBOL_ALIASES: Record<string, string> = {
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
  // Match "$250", "250 dollars", "250 dolar", "250 usd", or standalone number not followed by %
  const currencyMatch = text.match(/\$\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*(?:usd|usdt|dollars?|dolar)/i)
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

function fmtPriceCompact(p: number): string {
  if (p >= 100) return `$${p.toFixed(2)}`
  if (p >= 1) return `$${p.toFixed(3)}`
  return `$${p.toFixed(4)}`
}

interface ParsedToolCall {
  tool: VoiceIntentToolName
  args: Record<string, unknown>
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
        args: {
          symbol,
          condition: 'move_pct',
          targetValue: Number.parseFloat(pctMatch[1]),
        },
      }
    }

    const isBelow = /\b(below|under|di bawah|kurang dari|turun ke)\b|</.test(lower)
    const condition: PriceAlertCondition = isBelow ? 'below' : 'above'
    const target =
      extractNumberAfter(lower, /(?:above|below|under|di atas|di bawah|at|ke|>|<|\$)\s*(\d+(?:\.\d+)?)/i) ??
      extractAmountUsd(transcript)
    if (!target) {
      return {
        tool: 'propose_price_alert',
        args: { symbol, condition: 'move_pct', targetValue: 3 },
      }
    }
    return {
      tool: 'propose_price_alert',
      args: { symbol, condition, targetValue: target },
    }
  }

  // 3. Add Margin
  if (/\b(margin)\b/.test(lower) && /\b(add|tambah|top\s*up|plus|\+)\b/.test(lower)) {
    const symbol = extractSymbolFromText(transcript, fallbackSymbol)
    if (!symbol) return null
    const amountUsd = extractAmountUsd(transcript) ?? 500
    return {
      tool: 'propose_add_margin',
      args: { symbol, amountUsd },
    }
  }

  // 4. Close Position
  if (/\b(close|tutup|cut|exit|likuidasi)\b/.test(lower)) {
    const symbol = extractSymbolFromText(transcript, fallbackSymbol)
    if (!symbol) return null
    let closePct: 25 | 50 | 100 = 100
    if (/\b(25\s*%|seperempat|quarter)\b/.test(lower)) closePct = 25
    else if (/\b(50\s*%|half|setengah|separuh)\b/.test(lower)) closePct = 50
    return {
      tool: 'propose_close_position',
      args: { symbol, closePct },
    }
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
      args: {
        symbol,
        side: isShort && !isLong ? 'short' : 'long',
        notionalUsd,
        stopLossPct,
      },
    }
  }

  return null
}

export class VoiceIntentService {
  private readonly config: ServerConfig
  private readonly okxPublic: OkxPublicClient
  private readonly fetchFn: typeof fetch

  constructor(deps: {
    config: ServerConfig
    okxPublic: OkxPublicClient
    fetchFn?: typeof fetch
  }) {
    this.config = deps.config
    this.okxPublic = deps.okxPublic
    this.fetchFn = deps.fetchFn ?? fetch
  }

  async handleVoiceIntent(
    req: VoiceIntentRequest,
  ): Promise<{ status: number; body: VoiceIntentResponse }> {
    const context: VoiceIntentContext = req.context ?? {}
    let transcript = req.text?.trim() ?? ''

    // Step 1: Transcribe audio via Groq Whisper when audioBase64 is supplied.
    if (!transcript && req.audioBase64) {
      if (!this.config.groqApiKey) {
        return {
          status: 503,
          body: {
            ok: false,
            configured: false,
            source: 'deterministic',
            transcript: '',
            error: 'GROQ_NOT_CONFIGURED',
            message:
              'Configure GROQ_API_KEY for Whisper audio transcription (text command bar works without a key).',
          },
        }
      }

      try {
        transcript = await this.transcribeWithGroq(
          req.audioBase64,
          req.audioFormat ?? 'pcm16',
          context.language,
        )
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Whisper audio transcription failed'
        return {
          status: 502,
          body: {
            ok: false,
            configured: true,
            source: 'groq',
            transcript: '',
            error: 'STT_FAILED',
            message: msg,
          },
        }
      }
    }

    if (!transcript) {
      return {
        status: 400,
        body: {
          ok: false,
          configured: Boolean(this.config.groqApiKey),
          source: 'deterministic',
          transcript: '',
          error: 'EMPTY_INPUT',
          message: 'Provide spoken audio or a text command.',
        },
      }
    }

    // Step 2: Native Groq LLM Tool Calling (falling back cleanly to bilingual deterministic parser).
    let parsed: ParsedToolCall | null = null
    let source: 'groq' | 'deterministic' = 'deterministic'

    if (this.config.groqApiKey) {
      const llmCall = await this.callGroqTools(transcript, context)
      if (llmCall) {
        parsed = llmCall
        source = 'groq'
      }
    }

    if (!parsed) {
      parsed = parseDeterministicVoiceIntent(transcript, context)
      source = 'deterministic'
    }

    if (!parsed) {
      return {
        status: 422,
        body: {
          ok: false,
          configured: Boolean(this.config.groqApiKey),
          source,
          transcript,
          error: 'UNRECOGNIZED_INTENT',
          message: `Heard "${transcript}" — try "Long $250", "Close 50% SOL", "Add $500 margin", or "Alert GRAM +3%".`,
        },
      }
    }

    return await this.validateAndBuildResponse(parsed, transcript, source, context)
  }

  private async transcribeWithGroq(
    audioBase64: string,
    format: 'pcm16' | 'webm' | 'wav',
    language?: 'en' | 'id',
  ): Promise<string> {
    const rawBytes = new Uint8Array(Buffer.from(audioBase64, 'base64'))
    if (rawBytes.byteLength === 0) {
      throw new Error('Audio payload is empty.')
    }

    const uploadBytes = format === 'pcm16' ? wrapPcm16ToWav(rawBytes, 16_000, 1) : rawBytes
    const mime = format === 'webm' ? 'audio/webm' : 'audio/wav'
    const filename = format === 'webm' ? 'voice.webm' : 'voice.wav'

    const form = new FormData()
    form.append('file', new Blob([uploadBytes.slice()], { type: mime }), filename)
    form.append('model', GROQ_WHISPER_MODEL)
    form.append('prompt', WHISPER_DOMAIN_PROMPT)
    if (language === 'en' || language === 'id') {
      form.append('language', language)
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15_000)

    try {
      const res = await this.fetchFn(GROQ_WHISPER_URL, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.config.groqApiKey}`,
        },
        body: form,
        signal: controller.signal,
      })
      if (!res.ok) {
        throw new Error(`Groq Whisper HTTP ${res.status}`)
      }
      const data = (await res.json()) as { text?: string }
      return (data.text ?? '').trim()
    } finally {
      clearTimeout(timer)
    }
  }

  private async callGroqTools(
    transcript: string,
    context: VoiceIntentContext,
  ): Promise<ParsedToolCall | null> {
    if (!this.config.groqApiKey) return null

    const livePrices: Record<string, number> = {}
    const focusSymbols = new Set<string>()
    if (context.activeSymbol) focusSymbols.add(context.activeSymbol.toUpperCase())
    for (const pos of context.openPositions ?? []) {
      focusSymbols.add(pos.symbol.toUpperCase())
    }
    await Promise.all(
      [...focusSymbols].map(async sym => {
        const price = await this.okxPublic.fetchSymbolPrice(sym).catch(() => null)
        if (price !== null && price > 0) {
          livePrices[sym] = price
        }
      }),
    )

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 12_000)

    try {
      const res = await this.fetchFn(GROQ_CHAT_URL, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.config.groqApiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: this.config.groqLlmModel ?? DEFAULT_GROQ_LLM_MODEL,
          temperature: 0,
          tools: VOICE_TOOLS,
          tool_choice: 'auto',
          messages: [
            {
              role: 'system',
              content: [
                'You are Takyo, an Even G2 smart glasses Voice Intent router for OKX V5 Demo trading.',
                'Map the trader utterance (English, Bahasa Indonesia, or mixed) to exactly ONE tool call.',
                'If the coin is omitted, inherit activeSymbol from context. If the USD amount is omitted, inherit defaultNotionalUsd.',
                `Allowed symbols: ${ALL_CATALOG_SYMBOLS.join(', ')}.`,
                `Never execute trades—only propose actions for the Confirm Gate.`,
              ].join(' '),
            },
            {
              role: 'user',
              content: JSON.stringify({ transcript, context, livePrices }),
            },
          ],
        }),
        signal: controller.signal,
      })

      if (!res.ok) return null
      const data = (await res.json()) as {
        choices?: Array<{
          message?: {
            tool_calls?: Array<{
              function?: { name?: string; arguments?: string }
            }>
          }
        }>
      }
      const toolCall = data.choices?.[0]?.message?.tool_calls?.[0]
      const name = toolCall?.function?.name as VoiceIntentToolName | undefined
      const rawArgs = toolCall?.function?.arguments
      if (!name || !rawArgs) return null

      const args = JSON.parse(rawArgs) as Record<string, unknown>
      return { tool: name, args }
    } catch {
      return null
    } finally {
      clearTimeout(timer)
    }
  }

  private async validateAndBuildResponse(
    parsed: ParsedToolCall,
    transcript: string,
    source: 'groq' | 'deterministic',
    context: VoiceIntentContext,
  ): Promise<{ status: number; body: VoiceIntentResponse }> {
    const configured = Boolean(this.config.groqApiKey)

    if (parsed.tool === 'switch_g2_view') {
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

    const rawSymbol = String(parsed.args.symbol ?? context.activeSymbol ?? '')
      .toUpperCase()
      .trim()
    const symbol = SYMBOL_ALIASES[rawSymbol] ?? rawSymbol
    if (!ALL_CATALOG_SYMBOLS.includes(symbol)) {
      return {
        status: 400,
        body: {
          ok: false,
          configured,
          source,
          transcript,
          error: 'INVALID_SYMBOL',
          message: `Symbol "${rawSymbol || '?'}" is not supported on Takyo's OKX SWAP catalog.`,
        },
      }
    }

    const livePrice = await this.okxPublic.fetchSymbolPrice(symbol).catch(() => null)

    if (parsed.tool === 'propose_open_order') {
      const side = parsed.args.side === 'short' ? 'short' : 'long'
      const notionalUsd = Number(
        parsed.args.notionalUsd ?? context.defaultNotionalUsd ?? DEFAULT_NOTIONAL_USD,
      )
      if (!Number.isFinite(notionalUsd) || notionalUsd <= 0) {
        return {
          status: 400,
          body: {
            ok: false,
            configured,
            source,
            transcript,
            error: 'INVALID_NOTIONAL',
            message: 'Order notional must be a positive USD number.',
          },
        }
      }
      if (notionalUsd > this.config.maxOrderUsd) {
        return {
          status: 400,
          body: {
            ok: false,
            configured,
            source,
            transcript,
            error: 'MAX_ORDER_EXCEEDED',
            message: `Voice order $${notionalUsd} exceeds TAKYO_MAX_ORDER_USD ($${this.config.maxOrderUsd}).`,
          },
        }
      }

      const slRaw = Number(parsed.args.stopLossPct)
      const stopLossPct =
        Number.isFinite(slRaw) && slRaw > 0 && slRaw < 50 ? slRaw : DEFAULT_SL_PCT
      const slPrice =
        livePrice !== null
          ? side === 'long'
            ? livePrice * (1 - stopLossPct / 100)
            : livePrice * (1 + stopLossPct / 100)
          : null

      const proposal: TradeProposal = {
        action: 'open_order',
        symbol,
        side,
        notionalUsd: Math.round(notionalUsd),
        stopLossPct,
        estimatedPrice: livePrice ?? undefined,
        transcript,
        summaryLine: `${side.toUpperCase()} ${symbol} $${Math.round(notionalUsd)} · ISOLATED MKT`,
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
        symbol,
        closePct,
        estimatedPrice: livePrice ?? undefined,
        transcript,
        summaryLine: `CLOSE ${closePct}% ${symbol} · OKX DEMO`,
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
        return {
          status: 400,
          body: {
            ok: false,
            configured,
            source,
            transcript,
            error: 'INVALID_MARGIN_AMOUNT',
            message: 'Margin amount must be positive USD.',
          },
        }
      }
      if (amountUsd > this.config.maxOrderUsd) {
        return {
          status: 400,
          body: {
            ok: false,
            configured,
            source,
            transcript,
            error: 'MAX_ORDER_EXCEEDED',
            message: `Voice margin $${amountUsd} exceeds TAKYO_MAX_ORDER_USD ($${this.config.maxOrderUsd}).`,
          },
        }
      }

      const proposal: TradeProposal = {
        action: 'add_margin',
        symbol,
        amountUsd: Math.round(amountUsd),
        estimatedPrice: livePrice ?? undefined,
        transcript,
        summaryLine: `ADD +$${Math.round(amountUsd)} MARGIN · ${symbol}`,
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
      return {
        status: 400,
        body: {
          ok: false,
          configured,
          source,
          transcript,
          error: 'INVALID_ALERT_TARGET',
          message: 'Price alert targetValue must be positive.',
        },
      }
    }

    const proposal: TradeProposal = {
      action: 'set_alert',
      symbol,
      alertCondition: condition,
      alertTargetPrice: condition === 'move_pct' ? undefined : targetValue,
      alertMovePct: condition === 'move_pct' ? targetValue : undefined,
      estimatedPrice: livePrice ?? undefined,
      transcript,
      summaryLine:
        condition === 'move_pct'
          ? `SET ALERT ${symbol} +/-${targetValue}%`
          : `SET ALERT ${symbol} ${condition.toUpperCase()} ${fmtPriceCompact(targetValue)}`,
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
}
