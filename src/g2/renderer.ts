import { pxTruncate } from '@evenrealities/pretext'
import {
  getPinnedNarratives,
  getWrappedPinnedIndex,
  selectActiveNarrative,
  selectVisibleTokens,
  type G2HudState,
} from './state-machine.ts'

/**
 * Even G2 canvas is 576x288 with 8px padding on each side -> 560px inner width.
 * We budget 554px to keep a small kerning safety margin so every line stays strictly 1 line in LVGL.
 */
export const G2_MAX_CONTENT_WIDTH_PX = 560
const LINE_BUDGET_PX = 554
const BAR_BLOCKS = 8

function stripEmoji(text: string): string {
  return text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/\s+/g, ' ').trim()
}

function fitLine(text: string): string {
  return pxTruncate(stripEmoji(text), LINE_BUDGET_PX)
}

/**
 * Uses U+2588 (█) and U+2592 (▒), both verified present (advW=320 / 20px) in Even G2 LVGL firmware font.
 */
function buildSentimentBar(score: number): string {
  const filled = Math.max(0, Math.min(BAR_BLOCKS, Math.round((score / 100) * BAR_BLOCKS)))
  return `${'█'.repeat(filled)}${'▒'.repeat(BAR_BLOCKS - filled)}`
}

function formatCompactPrice(price: number): string {
  if (price >= 10_000) return `$${Math.round(price)}`
  if (price >= 100) return `$${price.toFixed(1)}`
  if (price >= 1) return `$${price.toFixed(2)}`
  if (price >= 0.01) return `$${price.toFixed(3)}`
  return `$${price.toFixed(5)}`
}

function formatSignedPct(val: number): string {
  const arrow = val >= 0 ? '▲' : '▼'
  return `${arrow}${Math.abs(val).toFixed(1)}%`
}

function formatFundingPct(rate: number | null): string {
  if (rate === null) return 'N/A'
  const pct = rate * 100
  const sign = pct >= 0 ? '+' : ''
  return `${sign}${pct.toFixed(3)}%`
}

/**
 * Renders the 576x288 root Narrative Radar screen (strictly <= 5 single lines, zero emoji).
 */
export function renderRadarHud(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const pinnedTotal = state.preferences.pinnedNarrativeIds.length

  if (!state.radar) {
    const statusLine = state.radarError
      ? isId
        ? `OKX LIVE GAGAL: ${state.radarError}`
        : `OKX LIVE ERROR: ${state.radarError}`
      : isId
        ? 'Menghubungkan radar OKX SWAP & RSS...'
        : 'Syncing live OKX SWAP & RSS feeds...'

    return [
      fitLine(`TAKYO RADAR | 0/${pinnedTotal}`),
      fitLine(statusLine),
      fitLine('▒▒▒▒▒▒▒▒ --'),
      fitLine(isId ? 'Mode: Data Pasar Langsung (Zero Mock)' : 'Mode: Live Market Feed (Zero Mock)'),
      fitLine(isId ? '[GESER] Narasi  [2x] Keluar' : '[SWIPE] Narrative  [2x] Exit'),
    ].join('\n')
  }

  const pinned = getPinnedNarratives(state)
  const active = selectActiveNarrative(state)
  if (!active) {
    return [
      fitLine('TAKYO RADAR | 0/0'),
      fitLine(isId ? 'Belum ada Narasi tersemat' : 'No Pinned Narratives selected'),
      fitLine('▒▒▒▒▒▒▒▒ --'),
      fitLine(isId ? 'Atur di Companion WebView' : 'Pin 1-5 Narratives in Companion'),
      fitLine('[2x] Exit'),
    ].join('\n')
  }

  const currentIdx = getWrappedPinnedIndex(state, pinned.length)
  const visibleTokens = selectVisibleTokens(state, active)
  const activeTokenIdx =
    visibleTokens.length > 0 ? state.activeTokenIndex % visibleTokens.length : 0

  // Show a sliding window of up to 3 tokens so all 4 enabled symbols are reachable via 1x Tap.
  const windowSize = 3
  const windowStart =
    visibleTokens.length > windowSize
      ? Math.max(0, Math.min(activeTokenIdx - 1, visibleTokens.length - windowSize))
      : 0
  const windowedTokens = visibleTokens.slice(windowStart, windowStart + windowSize)

  const bar = buildSentimentBar(active.sentimentScore)
  const line1 = `RADAR ${currentIdx + 1}/${pinned.length} · ${active.shortName} ${active.sentimentScore} ${active.sentimentDirection} ${bar}`

  const tokenChips = windowedTokens.map((token, offset) => {
    const marker = windowStart + offset === activeTokenIdx ? '>' : ''
    return `${marker}${token.symbol} ${formatCompactPrice(token.price)} ${formatSignedPct(token.change24hPct)}`
  })
  const line2 = tokenChips.join(' | ')

  const line3 = `24H ${formatSignedPct(active.avgChange24hPct)} | FUND ${formatFundingPct(active.avgFundingRate)} | $${state.preferences.defaultNotionalUsd} OKX`
  const line4 = `DRV: ${active.driver}`
  const line5 = isId
    ? '[GESER] Narasi  [1x] Token  [2x] Keluar'
    : '[SWIPE] Narrative  [1x] Token  [2x] Exit'

  return [fitLine(line1), fitLine(line2), fitLine(line3), fitLine(line4), fitLine(line5)].join('\n')
}
