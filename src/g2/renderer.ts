import { pxTruncate } from '@evenrealities/pretext'
import {
  DEFAULT_ADD_MARGIN_USD,
  getPinnedNarratives,
  getWrappedPinnedIndex,
  selectActiveNarrative,
  selectActivePosition,
  selectLeadToken,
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

function formatSignedUsd(val: number): string {
  const sign = val >= 0 ? '+' : '-'
  return `${sign}$${Math.abs(val).toFixed(2)}`
}

function formatFundingPct(rate: number | null): string {
  if (rate === null) return 'N/A'
  const pct = rate * 100
  const sign = pct >= 0 ? '+' : ''
  return `${sign}${pct.toFixed(3)}%`
}

function renderVoiceCaptureScreen(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const lead = selectLeadToken(state)
  const contextStr = lead
    ? `${lead.symbol} ${formatCompactPrice(lead.price)} | DEFAULT $${state.preferences.defaultNotionalUsd}`
    : `DEFAULT $${state.preferences.defaultNotionalUsd}`

  if (state.voicePhase === 'thinking') {
    return [
      fitLine('VOICE INTENT · THINKING...'),
      fitLine(isId ? 'Memproses suara via Groq Whisper + Tools...' : 'Parsing voice via Groq Whisper + Tools...'),
      fitLine(contextStr),
      fitLine(isId ? 'Semua aksi masuk Confirm Gate dulu' : 'All actions route to Confirm Gate first'),
      fitLine('[2x] Cancel'),
    ].join('\n')
  }

  return [
    fitLine('VOICE INTENT · LISTENING...'),
    fitLine(
      isId
        ? 'Ucapkan: "Long 200", "Tutup 50%", "Alert +3%"'
        : 'Speak: "Long $200", "Close 50%", "Alert +3%"',
    ),
    fitLine(contextStr),
    fitLine(isId ? 'G2 Mic Aktif (16 kHz PCM)' : 'G2 Mic Active (16 kHz PCM)'),
    fitLine(isId ? '[LEPAS / 1x] Kirim  [2x] Batal' : '[RELEASE / 1x] Send  [2x] Cancel'),
  ].join('\n')
}

function renderAlertInterruptScreen(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const alert = state.activeAlert
  if (!alert) {
    return fitLine('ALERT · CLEARED')
  }

  const triggerPx = formatCompactPrice(alert.triggeredPrice ?? alert.currentPrice ?? alert.baselinePrice)
  const targetDesc =
    alert.condition === 'above' && alert.upperTargetPrice !== null
      ? `(> ${formatCompactPrice(alert.upperTargetPrice)})`
      : alert.condition === 'below' && alert.lowerTargetPrice !== null
        ? `(< ${formatCompactPrice(alert.lowerTargetPrice)})`
        : `(+/-${alert.movePct ?? 3}% from ${formatCompactPrice(alert.baselinePrice)})`

  return [
    fitLine(`ALERT HIT · ${alert.symbol} ${triggerPx} ${targetDesc}`),
    fitLine(
      isId
        ? `Harga live OKX menembus target ${alert.symbol}`
        : `Live OKX price crossed your ${alert.symbol} trigger`,
    ),
    fitLine(`PAIR: ${alert.instId} | LIVE OKX SWAP`),
    fitLine(isId ? '1x Tap untuk langsung buka Quick Actions' : '1x Tap jumps straight to Quick Actions'),
    fitLine(isId ? '[1x] TINDAK  [2x] TUTUP' : '[1x] ACT  [2x] DISMISS'),
  ].join('\n')
}

function renderQuickActionsScreen(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const lead = selectLeadToken(state)
  const notional = state.preferences.defaultNotionalUsd
  const symbolLabel = lead ? `${lead.symbol} ${formatCompactPrice(lead.price)}` : 'OKX SWAP'

  const actions = [
    `LONG $${notional}`,
    `SHORT $${notional}`,
    'SET ALERT +/-3%',
    'TRADING SESSION',
  ]
  const activeIdx = state.quickActionIndex % actions.length
  const marked = actions.map((label, idx) => (idx === activeIdx ? `>${label}` : ` ${label}`))

  const line1 = `QUICK ACTIONS · ${symbolLabel}`
  const line2 = `${marked[0]} | ${marked[1]}`
  const line3 = `${marked[2]} | ${marked[3]}`
  const line4 =
    state.noticeLine ??
    (isId
      ? 'OKX V5 Demo · Semua aksi melewati Confirm Gate'
      : 'OKX V5 Demo · All writes pass through Confirm Gate')
  const line5 = isId
    ? '[GESER] Pilih  [1x] Buka  [2x] Kembali'
    : '[SWIPE] Select  [1x] Open  [2x] Back'

  return [fitLine(line1), fitLine(line2), fitLine(line3), fitLine(line4), fitLine(line5)].join('\n')
}

function renderConfirmGateScreen(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const proposal = state.pendingProposal
  const isAlert = proposal?.action === 'set_alert'

  const line1 = isAlert
    ? 'CONFIRM GATE · LIVE PRICE ALERT'
    : 'CONFIRM GATE · DEMO ONLY · NOT ADVICE'
  const line2 = proposal ? proposal.summaryLine : 'NO PENDING ACTION'

  let line3 = proposal ? proposal.detailLine : ''
  let line4 = proposal?.transcript
    ? `HEARD: "${proposal.transcript}"`
    : isId
      ? 'Menunggu konfirmasi 1x Tap'
      : 'Awaiting explicit 1x Tap approval'
  let line5 = isId ? '[1x] KONFIRMASI  [2x] BATAL' : '[1x] CONFIRM  [2x] CANCEL'

  if (state.confirmStatus === 'executing') {
    line4 = isAlert
      ? 'Arming live OKX Price Alert...'
      : isId
        ? 'Mengirim order ke OKX V5 Demo...'
        : 'Submitting to OKX V5 Demo...'
    line5 = 'PLEASE WAIT...'
  } else if (state.confirmStatus === 'done') {
    line3 = state.confirmReceipt ?? (isAlert ? 'PRICE ALERT ARMED' : 'FILLED ON OKX DEMO')
    line4 = isAlert
      ? 'Monitoring live OKX SWAP prices'
      : isId
        ? 'Tercatat di OKX Demo Order History'
        : 'Recorded in OKX Demo Order History'
    line5 = isAlert ? '[1x/2x] BACK' : isId ? '[1x/2x] KE SESSION' : '[1x/2x] TRADING SESSION'
  } else if (state.confirmStatus === 'error') {
    line3 = `ERR: ${state.confirmReceipt ?? 'Execution failed'}`
    line4 = isId ? 'Aksi dibatalkan · Zero mock fill' : 'Action not filled · Zero mock fill'
    line5 = isId ? '[1x/2x] KEMBALI' : '[1x/2x] BACK'
  }

  return [fitLine(line1), fitLine(line2), fitLine(line3), fitLine(line4), fitLine(line5)].join('\n')
}

function renderTradingSessionScreen(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const session = state.session

  if (!session) {
    return [
      fitLine('TRADING SESSION · OKX V5 DEMO'),
      fitLine(isId ? 'Memuat saldo & posisi OKX Demo...' : 'Syncing OKX V5 Demo account...'),
      fitLine('Mode: x-simulated-trading: 1'),
      fitLine('Zero Mock Policy'),
      fitLine(isId ? '[2x] Kembali ke Radar' : '[2x] Back to Radar'),
    ].join('\n')
  }

  if (!session.configured) {
    return [
      fitLine('TRADING SESSION · KEYS NOT SET'),
      fitLine(isId ? 'Set OKX_DEMO_* di server .env' : 'Set OKX_DEMO_* env vars on server'),
      fitLine(isId ? 'Data pasar & berita tetap 100% live' : 'Live prices & RSS news remain active'),
      fitLine('Demo-only · Zero fake balances'),
      fitLine(isId ? '[2x] Kembali ke Radar' : '[2x] Back to Radar'),
    ].join('\n')
  }

  const eq = session.account ? `$${session.account.totalEquityUsd.toFixed(2)}` : '$--'
  const upl = session.account ? formatSignedUsd(session.account.unrealizedPnlUsd) : '$0.00'
  const positions = session.positions

  if (positions.length === 0) {
    return [
      fitLine(`SESSION · EQ ${eq} | UPL ${upl}`),
      fitLine(isId ? 'Tidak ada posisi SWAP terbuka' : 'No open OKX Demo SWAP positions'),
      fitLine(
        session.account
          ? `AVAIL $${session.account.availableUsd.toFixed(2)} USDT`
          : 'OKX V5 Demo Connected',
      ),
      fitLine(isId ? 'Buka posisi via Quick Actions / Suara' : 'Open via Quick Actions or Hold Voice'),
      fitLine(isId ? '[2x] Kembali ke Radar' : '[2x] Back to Radar'),
    ].join('\n')
  }

  const pos = selectActivePosition(state)!
  const posIdx = ((state.sessionPositionIndex % positions.length) + positions.length) % positions.length
  const line1 = `SESSION ${posIdx + 1}/${positions.length} · EQ ${eq} | UPL ${upl}`
  const line2 = `${pos.side.toUpperCase()} ${pos.symbol} ${pos.leverage}x | ${formatSignedUsd(pos.unrealizedPnlUsd)} (${formatSignedPct(pos.unrealizedPnlPct)})`

  if (state.sessionActionOpen) {
    const riskChoices = ['CLOSE 50%', 'CLOSE ALL', `ADD $${DEFAULT_ADD_MARGIN_USD} MARGIN`]
    const line3 = riskChoices
      .map((label, idx) => (idx === state.sessionActionIndex ? `>${label}` : ` ${label}`))
      .join(' | ')
    const line4 = `ENTRY ${formatCompactPrice(pos.entryPrice)} | MARK ${formatCompactPrice(pos.markPrice)}`
    const line5 = isId
      ? '[GESER] Pilih  [1x] Confirm Gate  [2x] Batal'
      : '[SWIPE] Pick  [1x] Confirm Gate  [2x] Cancel'
    return [fitLine(line1), fitLine(line2), fitLine(line3), fitLine(line4), fitLine(line5)].join('\n')
  }

  const liq = pos.liquidationPrice ? formatCompactPrice(pos.liquidationPrice) : 'N/A'
  const line3 = `ENTRY ${formatCompactPrice(pos.entryPrice)} | MARK ${formatCompactPrice(pos.markPrice)} | LIQ ${liq}`
  const line4 = `SIZE $${pos.notionalUsd.toFixed(0)} | MARGIN $${pos.marginUsd.toFixed(1)} (${pos.mgnMode.toUpperCase()})`
  const line5 = isId
    ? '[GESER] Posisi  [1x] Aksi Risiko  [2x] Radar'
    : '[SWIPE] Position  [1x] Risk Action  [2x] Radar'

  return [fitLine(line1), fitLine(line2), fitLine(line3), fitLine(line4), fitLine(line5)].join('\n')
}

/**
 * Renders the active 576x288 G2 HUD screen (strictly <= 5 single lines, zero emoji).
 */
export function renderRadarHud(state: G2HudState): string {
  if (state.screen === 'voice-capture') {
    return renderVoiceCaptureScreen(state)
  }
  if (state.screen === 'alert-interrupt') {
    return renderAlertInterruptScreen(state)
  }
  if (state.screen === 'quick-actions') {
    return renderQuickActionsScreen(state)
  }
  if (state.screen === 'confirm-gate') {
    return renderConfirmGateScreen(state)
  }
  if (state.screen === 'trading-session') {
    return renderTradingSessionScreen(state)
  }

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
  const line4 = state.noticeLine ?? `DRV: ${active.driver}`
  const line5 = isId
    ? '[GESER] Narasi [1x] Aksi [TAHAN] Suara [2x] Keluar'
    : '[SWIPE] Radar [1x] Act [HOLD] Voice [2x] Exit'

  return [fitLine(line1), fitLine(line2), fitLine(line3), fitLine(line4), fitLine(line5)].join('\n')
}
