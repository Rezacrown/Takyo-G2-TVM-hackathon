import { ALL_CATALOG_SYMBOLS, NARRATIVE_CATALOG } from '../../src/shared/catalog.ts'
import type { VoiceIntentToolName } from '../../src/shared/types.ts'

export const DEFAULT_SL_PCT = 3

export interface ParsedToolCall {
  tool: VoiceIntentToolName
  args: Record<string, unknown>
}

export const WHISPER_DOMAIN_PROMPT = [
  'Crypto trading Voice Intent phrases in English and Bahasa Indonesia.',
  'Tokens:',
  ALL_CATALOG_SYMBOLS.join(', '),
  'Terms: long, short, buy, sell, beli, jual, close, tutup, setengah, semua, add margin, tambah margin, alert, ingatkan, stop loss, trading session, narrative radar.',
].join(' ')

export const VOICE_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'propose_open_order',
      description:
        'Propose opening an isolated-margin OKX Demo perpetual swap position (routes to Confirm Gate, never executes directly).',
      parameters: {
        type: 'object',
        properties: {
          symbol: {
            type: 'string',
            description: 'Ticker symbol from catalog (e.g. NEAR, SOL, GRAM, BTC).',
          },
          side: { type: 'string', enum: ['long', 'short'] },
          notionalUsd: { type: 'number', description: 'Order size in USD.' },
          stopLossPct: {
            type: 'number',
            description: 'Optional stop-loss percentage (default 3).',
          },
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
      description:
        'Propose arming a live Price Alert on a symbol (above price, below price, or +/- percent move).',
      parameters: {
        type: 'object',
        properties: {
          symbol: { type: 'string' },
          condition: { type: 'string', enum: ['above', 'below', 'move_pct'] },
          targetValue: {
            type: 'number',
            description: 'Target USD price (for above/below) or percentage (for move_pct).',
          },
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
