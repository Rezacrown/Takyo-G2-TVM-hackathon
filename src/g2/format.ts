import { pxTruncate } from '@evenrealities/pretext'

/**
 * Even G2 canvas is 576x288 with 8px padding on each side -> 560px inner width.
 * Budget 554px to keep a small kerning safety margin so every line stays 1 line in LVGL.
 */
export const G2_MAX_CONTENT_WIDTH_PX = 560
const LINE_BUDGET_PX = 554
const BAR_BLOCKS = 8

export function stripEmoji(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trimEnd()
}

export function fitLine(text: string): string {
  return pxTruncate(stripEmoji(text), LINE_BUDGET_PX)
}

export function buildSentimentBar(score: number): string {
  const filled = Math.max(0, Math.min(BAR_BLOCKS, Math.round((score / 100) * BAR_BLOCKS)))
  return `${'█'.repeat(filled)}${'▒'.repeat(BAR_BLOCKS - filled)}`
}

export function formatCompactPrice(price: number): string {
  if (price >= 10_000) return `$${Math.round(price)}`
  if (price >= 100) return `$${price.toFixed(1)}`
  if (price >= 1) return `$${price.toFixed(2)}`
  if (price >= 0.01) return `$${price.toFixed(3)}`
  return `$${price.toFixed(5)}`
}

export function formatSignedPct(val: number): string {
  const arrow = val >= 0 ? '▲' : '▼'
  return `${arrow}${Math.abs(val).toFixed(1)}%`
}

export function formatSignedUsd(val: number): string {
  const sign = val >= 0 ? '+' : '-'
  return `${sign}$${Math.abs(val).toFixed(2)}`
}

export function formatFundingPct(rate: number | null): string {
  if (rate === null) return 'N/A'
  const pct = rate * 100
  const sign = pct >= 0 ? '+' : ''
  return `${sign}${pct.toFixed(3)}%`
}
