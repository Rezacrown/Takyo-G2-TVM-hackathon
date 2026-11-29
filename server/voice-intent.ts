import { ALL_CATALOG_SYMBOLS } from '../src/shared/catalog.ts'
import type {
  VoiceIntentContext,
  VoiceIntentRequest,
  VoiceIntentResponse,
  VoiceIntentToolName,
} from '../src/shared/types.ts'
import { DEFAULT_GROQ_LLM_MODEL, type ServerConfig } from './config.ts'
import type { OkxPublicClient } from './okx-public.ts'
import { parseDeterministicVoiceIntent } from './voice/deterministic-parser.ts'
import {
  buildSwitchViewResponse,
  buildValidatedVoiceResponse,
  resolveCatalogSymbol,
  voiceErrorResult,
} from './voice/proposal-builder.ts'
import {
  VOICE_TOOLS,
  WHISPER_DOMAIN_PROMPT,
  type ParsedToolCall,
} from './voice/tools-schema.ts'
import { wrapPcm16ToWav } from './voice/wav.ts'

export { parseDeterministicVoiceIntent } from './voice/deterministic-parser.ts'
export { wrapPcm16ToWav } from './voice/wav.ts'

const GROQ_WHISPER_URL = 'https://api.groq.com/openai/v1/audio/transcriptions'
const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions'
const GROQ_WHISPER_MODEL = 'whisper-large-v3-turbo'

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
    const configured = Boolean(this.config.groqApiKey)
    let transcript = req.text?.trim() ?? ''

    // Step 1: Transcribe audio via Groq Whisper when audioBase64 is supplied.
    if (!transcript && req.audioBase64) {
      if (!configured) {
        return voiceErrorResult(503, {
          configured: false,
          source: 'deterministic',
          transcript: '',
          error: 'GROQ_NOT_CONFIGURED',
          message:
            'Configure GROQ_API_KEY for Whisper audio transcription (text Voice Intent bar works without a key).',
        })
      }
      try {
        transcript = await this.transcribeWithGroq(
          req.audioBase64,
          req.audioFormat ?? 'pcm16',
          context.language,
        )
      } catch (error) {
        return voiceErrorResult(502, {
          configured: true,
          source: 'groq',
          transcript: '',
          error: 'STT_FAILED',
          message: error instanceof Error ? error.message : 'Whisper audio transcription failed',
        })
      }
    }

    if (!transcript) {
      return voiceErrorResult(400, {
        configured,
        source: 'deterministic',
        transcript: '',
        error: 'EMPTY_INPUT',
        message: 'Provide spoken audio or a Voice Intent phrase.',
      })
    }

    // Step 2: Native Groq LLM Tool Calling (falling back cleanly to bilingual deterministic parser).
    let parsed: ParsedToolCall | null = null
    let source: 'groq' | 'deterministic' = 'deterministic'

    if (configured) {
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
      return voiceErrorResult(422, {
        configured,
        source,
        transcript,
        error: 'UNRECOGNIZED_INTENT',
        message: `Heard "${transcript}" — try "Long $250", "Close 50% SOL", "Add $500 margin", or "Alert GRAM +3%".`,
      })
    }

    if (parsed.tool === 'switch_g2_view') {
      return buildSwitchViewResponse(parsed, transcript, source, configured)
    }

    const symbol = resolveCatalogSymbol(parsed.args.symbol, context.activeSymbol)
    if (!symbol) {
      return voiceErrorResult(400, {
        configured,
        source,
        transcript,
        error: 'INVALID_SYMBOL',
        message: `Symbol "${String(parsed.args.symbol ?? '?')}" is not supported on Takyo's OKX Demo SWAP catalog.`,
      })
    }

    const livePrice = await this.okxPublic.fetchSymbolPrice(symbol).catch(() => null)
    return buildValidatedVoiceResponse({
      parsed,
      transcript,
      source,
      context,
      configured,
      maxOrderUsd: this.config.maxOrderUsd,
      livePrice,
      resolvedSymbol: symbol,
    })
  }

  private async transcribeWithGroq(
    audioBase64: string,
    format: 'pcm16' | 'webm' | 'wav',
    language?: 'en' | 'id',
  ): Promise<string> {
    const rawBytes = new Uint8Array(Buffer.from(audioBase64, 'base64'))
    if (rawBytes.byteLength === 0) throw new Error('Audio payload is empty.')

    const uploadBytes = format === 'pcm16' ? wrapPcm16ToWav(rawBytes, 16_000, 1) : rawBytes
    const mime = format === 'webm' ? 'audio/webm' : 'audio/wav'
    const filename = format === 'webm' ? 'voice.webm' : 'voice.wav'

    const form = new FormData()
    form.append('file', new Blob([uploadBytes.slice()], { type: mime }), filename)
    form.append('model', GROQ_WHISPER_MODEL)
    form.append('prompt', WHISPER_DOMAIN_PROMPT)
    if (language === 'en' || language === 'id') form.append('language', language)

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15_000)
    try {
      const res = await this.fetchFn(GROQ_WHISPER_URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.config.groqApiKey}` },
        body: form,
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(`Groq Whisper HTTP ${res.status}`)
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
    for (const pos of context.openPositions ?? []) focusSymbols.add(pos.symbol.toUpperCase())

    await Promise.all(
      [...focusSymbols].map(async sym => {
        const price = await this.okxPublic.fetchSymbolPrice(sym).catch(() => null)
        if (price !== null && price > 0) livePrices[sym] = price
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
                'Never execute trades—only propose actions for the Confirm Gate.',
              ].join(' '),
            },
            { role: 'user', content: JSON.stringify({ transcript, context, livePrices }) },
          ],
        }),
        signal: controller.signal,
      })

      if (!res.ok) return null
      const data = (await res.json()) as {
        choices?: Array<{
          message?: { tool_calls?: Array<{ function?: { name?: string; arguments?: string } }> }
        }>
      }
      const toolCall = data.choices?.[0]?.message?.tool_calls?.[0]
      const name = toolCall?.function?.name as VoiceIntentToolName | undefined
      const rawArgs = toolCall?.function?.arguments
      if (!name || !rawArgs) return null
      return { tool: name, args: JSON.parse(rawArgs) as Record<string, unknown> }
    } catch {
      return null
    } finally {
      clearTimeout(timer)
    }
  }
}
