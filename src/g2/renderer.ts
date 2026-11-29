import {
  buildSentimentBar,
  fitLine,
  formatCompactPrice,
  formatFundingPct,
  formatSignedPct,
  formatSignedUsd,
} from './format.ts'
import {
  DEFAULT_ADD_MARGIN_USD,
  DEFAULT_STOP_LOSS_PCT,
  getPinnedNarratives,
  getWrappedPinnedIndex,
  selectActiveNarrative,
  selectActivePosition,
  selectLeadToken,
  selectVisibleTokens,
  type G2HudState,
} from './state-machine.ts'

export { G2_MAX_CONTENT_WIDTH_PX } from './format.ts'

function renderVoiceCaptureScreen(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const lead = selectLeadToken(state)
  const contextStr = lead
    ? `${lead.symbol} ${formatCompactPrice(lead.price)}  |  DEFAULT $${state.preferences.defaultNotionalUsd}`
    : `DEFAULT $${state.preferences.defaultNotionalUsd}`

  if (state.voicePhase === 'thinking') {
    return [
      fitLine('VOICE INTENT · THINKING...'),
      '',
      fitLine(isId ? 'Memproses suara via Groq Whisper + Tools...' : 'Parsing voice via Groq Whisper + Tools...'),
      fitLine(contextStr),
      fitLine(isId ? 'Semua aksi melewati Confirm Gate dulu' : 'All actions route to Confirm Gate first'),
      '',
      fitLine('[2x] Cancel'),
    ].join('\n')
  }

  return [
    fitLine('VOICE INTENT · LISTENING...'),
    '',
    fitLine(isId ? 'Ucapkan: "Long 200", "Tutup 50%", "Alert +3%"' : 'Speak: "Long $200", "Close 50%", "Alert +3%"'),
    fitLine(contextStr),
    fitLine(isId ? 'G2 Mic Aktif (16 kHz PCM)' : 'G2 Mic Active (16 kHz PCM)'),
    '',
    fitLine(isId ? '[LEPAS / 1x] Kirim   [2x] Batal' : '[RELEASE / 1x] Send   [2x] Cancel'),
  ].join('\n')
}

function renderAlertInterruptScreen(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const alert = state.activeAlert
  if (!alert) return fitLine('ALERT · CLEARED')

  const triggerPx = formatCompactPrice(alert.triggeredPrice ?? alert.currentPrice ?? alert.baselinePrice)
  const targetDesc =
    alert.condition === 'above' && alert.upperTargetPrice !== null
      ? `(> ${formatCompactPrice(alert.upperTargetPrice)})`
      : alert.condition === 'below' && alert.lowerTargetPrice !== null
        ? `(< ${formatCompactPrice(alert.lowerTargetPrice)})`
        : `(+/-${alert.movePct ?? 3}% from ${formatCompactPrice(alert.baselinePrice)})`

  return [
    fitLine(`ALERT HIT · ${alert.symbol} ${triggerPx} ${targetDesc}`),
    '',
    fitLine(isId ? `Harga live OKX menembus target ${alert.symbol}` : `Live OKX price crossed your ${alert.symbol} trigger`),
    fitLine(`PAIR: ${alert.instId}  |  LIVE OKX SWAP`),
    fitLine(isId ? '1x Tap untuk langsung buka Quick Actions' : '1x Tap jumps straight to Quick Actions'),
    '',
    fitLine(isId ? '[1x] TINDAK   [2x] TUTUP' : '[1x] ACT   [2x] DISMISS'),
  ].join('\n')
}

function renderTokenSelectScreen(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const active = selectActiveNarrative(state)
  if (!active) {
    return [
      fitLine(isId ? 'PILIH KOIN · TIDAK ADA DATA' : 'SELECT COIN · NO DATA'),
      '',
      fitLine('[2x] Back'),
    ].join('\n')
  }

  const visibleTokens = selectVisibleTokens(state, active)
  const selectedIdx = state.activeTokenIndex % (visibleTokens.length + 1)

  const rows = visibleTokens.map((token, idx) => {
    const cursor = idx === selectedIdx ? '>' : ' '
    const sym = token.symbol.padEnd(6, ' ')
    const px = formatCompactPrice(token.price).padEnd(10, ' ')
    return fitLine(`${cursor} ${sym} ${px} ${formatSignedPct(token.change24hPct)}`)
  })

  const sessionCursor = selectedIdx === visibleTokens.length ? '>' : ' '
  rows.push(fitLine(`${sessionCursor} TRADING SESSION`))

  return [
    fitLine(`${isId ? 'PILIH KOIN' : 'SELECT COIN'} · ${active.shortName} (${active.sentimentScore} ${active.sentimentDirection})`),
    '',
    ...rows,
    '',
    fitLine(isId ? '[GESER] Pilih Koin   [1x] Aksi   [2x] Narasi' : '[SWIPE] Pick Coin   [1x] Actions   [2x] Radar'),
  ].join('\n')
}

function renderQuickActionsScreen(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const lead = selectLeadToken(state)
  const notional = state.preferences.defaultNotionalUsd
  const symbolLabel = lead
    ? `${lead.symbol} ${formatCompactPrice(lead.price)} ${formatSignedPct(lead.change24hPct)}`
    : 'OKX SWAP'

  const actions = [
    `LONG $${notional}  (SL ${DEFAULT_STOP_LOSS_PCT}%)`,
    `SHORT $${notional}  (SL ${DEFAULT_STOP_LOSS_PCT}%)`,
    'SET ALERT +/-3%',
    'TRADING SESSION',
  ]
  const activeIdx = state.quickActionIndex % actions.length
  const rows = actions.map((label, idx) => fitLine(`${idx === activeIdx ? '>' : ' '} ${label}`))

  return [
    fitLine(`ACTIONS · ${symbolLabel}`),
    '',
    ...rows,
    '',
    fitLine(isId ? '[GESER] Pilih   [1x] Confirm   [2x] Koin' : '[SWIPE] Select   [1x] Confirm   [2x] Coins'),
  ].join('\n')
}

function renderConfirmGateScreen(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const proposal = state.pendingProposal
  const isAlert = proposal?.action === 'set_alert'

  const header = isAlert ? 'CONFIRM GATE · LIVE PRICE ALERT' : 'CONFIRM GATE · DEMO ONLY · NOT ADVICE'
  const summary = proposal ? proposal.summaryLine : 'NO PENDING ACTION'
  let detail = proposal ? proposal.detailLine : ''
  let statusLine = proposal?.transcript
    ? `HEARD: "${proposal.transcript}"`
    : isId
      ? 'Menunggu konfirmasi 1x Tap'
      : 'Awaiting explicit 1x Tap approval'
  let footer = isId ? '[1x] KONFIRMASI   [2x] BATAL' : '[1x] CONFIRM   [2x] CANCEL'

  if (state.confirmStatus === 'executing') {
    statusLine = isAlert
      ? 'Arming live OKX Price Alert...'
      : isId
        ? 'Mengirim order ke OKX V5 Demo...'
        : 'Submitting to OKX V5 Demo...'
    footer = 'PLEASE WAIT...'
  } else if (state.confirmStatus === 'done') {
    detail = state.confirmReceipt ?? (isAlert ? 'PRICE ALERT ARMED' : 'FILLED ON OKX DEMO')
    statusLine = isAlert
      ? 'Monitoring live OKX SWAP prices'
      : isId
        ? 'Tercatat di OKX Demo Order History'
        : 'Recorded in OKX Demo Order History'
    footer = isAlert ? '[1x/2x] BACK' : isId ? '[1x/2x] KE SESSION' : '[1x/2x] TRADING SESSION'
  } else if (state.confirmStatus === 'error') {
    detail = `ERR: ${state.confirmReceipt ?? 'Execution failed'}`
    statusLine = isId ? 'Aksi dibatalkan · Zero mock fill' : 'Action not filled · Zero mock fill'
    footer = isId ? '[1x/2x] KEMBALI' : '[1x/2x] BACK'
  }

  return [
    fitLine(header),
    '',
    fitLine(summary),
    fitLine(detail),
    '',
    fitLine(statusLine),
    '',
    fitLine(footer),
  ].join('\n')
}

function renderTradingSessionScreen(state: G2HudState): string {
  const isId = state.preferences.language === 'id'
  const session = state.session
  if (!session) {
    return [
      fitLine('TRADING SESSION · OKX V5 DEMO'),
      '',
      fitLine(isId ? 'Memuat saldo & posisi OKX Demo...' : 'Syncing OKX V5 Demo account...'),
      fitLine('Mode: x-simulated-trading: 1'),
      '',
      fitLine(isId ? '[2x] Kembali ke Radar' : '[2x] Back to Radar'),
    ].join('\n')
  }
  if (!session.configured) {
    return [
      fitLine('TRADING SESSION · KEYS NOT SET'),
      '',
      fitLine(isId ? 'Set OKX_DEMO_* di server .env' : 'Set OKX_DEMO_* env vars on server'),
      fitLine(isId ? 'Data pasar & berita tetap 100% live' : 'Live prices & RSS news remain active'),
      '',
      fitLine(isId ? '[2x] Kembali ke Radar' : '[2x] Back to Radar'),
    ].join('\n')
  }

  const eq = session.account ? `$${session.account.totalEquityUsd.toFixed(2)}` : '$--'
  const upl = session.account ? formatSignedUsd(session.account.unrealizedPnlUsd) : '$0.00'
  const positions = session.positions
  if (positions.length === 0) {
    return [
      fitLine(`SESSION · EQ ${eq}  |  UPL ${upl}`),
      '',
      fitLine(isId ? 'Tidak ada posisi SWAP terbuka' : 'No open OKX Demo SWAP positions'),
      fitLine(session.account ? `AVAIL $${session.account.availableUsd.toFixed(2)} USDT` : 'OKX V5 Demo Connected'),
      fitLine(isId ? 'Pilih Narasi -> Koin untuk buka posisi' : 'Pick Narrative -> Coin to open a position'),
      '',
      fitLine(isId ? '[2x] Kembali ke Radar' : '[2x] Back to Radar'),
    ].join('\n')
  }

  const pos = selectActivePosition(state)!
  const posIdx = ((state.sessionPositionIndex % positions.length) + positions.length) % positions.length

  if (state.sessionActionOpen) {
    const riskChoices = [
      'CLOSE 50%   (REDUCE-ONLY)',
      'CLOSE ALL   (FULL CLOSE)',
      `ADD +$${DEFAULT_ADD_MARGIN_USD} MARGIN`,
    ]
    const rows = riskChoices.map((label, idx) =>
      fitLine(`${idx === state.sessionActionIndex ? '>' : ' '} ${label}`),
    )
    return [
      fitLine(`RISK ACTION · ${pos.side.toUpperCase()} ${pos.symbol} ${pos.leverage}x`),
      '',
      ...rows,
      '',
      fitLine(isId ? '[GESER] Pilih   [1x] Confirm   [2x] Batal' : '[SWIPE] Select   [1x] Confirm   [2x] Cancel'),
    ].join('\n')
  }

  const liq = pos.liquidationPrice ? formatCompactPrice(pos.liquidationPrice) : 'N/A'
  return [
    fitLine(`SESSION ${posIdx + 1}/${positions.length} · EQ ${eq}  |  UPL ${upl}`),
    '',
    fitLine(`${pos.side.toUpperCase()} ${pos.symbol} ${pos.leverage}x   ${formatSignedUsd(pos.unrealizedPnlUsd)} (${formatSignedPct(pos.unrealizedPnlPct)})`),
    fitLine(`ENTRY ${formatCompactPrice(pos.entryPrice)}  |  MARK ${formatCompactPrice(pos.markPrice)}  |  LIQ ${liq}`),
    fitLine(`SIZE $${pos.notionalUsd.toFixed(0)}  |  MARGIN $${pos.marginUsd.toFixed(1)} (${pos.mgnMode.toUpperCase()})`),
    '',
    fitLine(isId ? '[GESER] Posisi   [1x] Aksi   [2x] Radar' : '[SWIPE] Position   [1x] Actions   [2x] Radar'),
  ].join('\n')
}

/**
 * Renders the active 576x288 G2 HUD screen with spacious vertical spacing (<= 9 lines / <= 272px, zero emoji).
 */
export function renderRadarHud(state: G2HudState): string {
  if (state.screen === 'voice-capture') return renderVoiceCaptureScreen(state)
  if (state.screen === 'alert-interrupt') return renderAlertInterruptScreen(state)
  if (state.screen === 'token-select') return renderTokenSelectScreen(state)
  if (state.screen === 'quick-actions') return renderQuickActionsScreen(state)
  if (state.screen === 'confirm-gate') return renderConfirmGateScreen(state)
  if (state.screen === 'trading-session') return renderTradingSessionScreen(state)

  const isId = state.preferences.language === 'id'
  const pinnedTotal = state.preferences.pinnedNarrativeIds.length
  if (!state.radar) {
    const statusLine = state.radarError
      ? `${isId ? 'OKX LIVE GAGAL' : 'OKX LIVE ERROR'}: ${state.radarError}`
      : isId
        ? 'Menghubungkan radar OKX SWAP & RSS...'
        : 'Syncing live OKX SWAP & RSS feeds...'
    return [
      fitLine(`TAKYO RADAR · 0/${pinnedTotal}`),
      '',
      fitLine(statusLine),
      fitLine('▒▒▒▒▒▒▒▒ --'),
      fitLine(isId ? 'Mode: Data Pasar Langsung (Zero Mock)' : 'Mode: Live Market Feed (Zero Mock)'),
      '',
      fitLine(isId ? '[GESER] Narasi   [2x] Keluar' : '[SWIPE] Narrative   [2x] Exit'),
    ].join('\n')
  }

  const pinned = getPinnedNarratives(state)
  const active = selectActiveNarrative(state)
  if (!active) {
    return [
      fitLine('TAKYO RADAR · 0/0'),
      '',
      fitLine(isId ? 'Belum ada Narasi tersemat' : 'No Pinned Narratives selected'),
      fitLine(isId ? 'Atur di halaman Market' : 'Pin 1-5 Narratives in Market'),
      '',
      fitLine('[2x] Exit'),
    ].join('\n')
  }

  const currentIdx = getWrappedPinnedIndex(state, pinned.length)
  const visibleTokens = selectVisibleTokens(state, active)
  const bar = buildSentimentBar(active.sentimentScore)

  const tokenLines = visibleTokens.slice(0, 4).map(token => {
    const sym = token.symbol.padEnd(6, ' ')
    const px = formatCompactPrice(token.price).padEnd(10, ' ')
    return fitLine(`· ${sym} ${px} ${formatSignedPct(token.change24hPct)}`)
  })

  const cleanDriver = (state.noticeLine ?? `DRV: ${active.driver}`).replace(/\s+/g, ' ').trim()
  const lines = [
    fitLine(`RADAR ${currentIdx + 1}/${pinned.length} · ${active.shortName}   ${active.sentimentScore} ${active.sentimentDirection} ${bar}`),
    fitLine(`24H ${formatSignedPct(active.avgChange24hPct)}  |  FUND ${formatFundingPct(active.avgFundingRate)}  |  $${state.preferences.defaultNotionalUsd} OKX`),
    '',
    ...tokenLines,
    ...(tokenLines.length < 4 ? [''] : []),
    fitLine(cleanDriver),
    fitLine(isId ? '[GESER] Narasi   [1x] Pilih Koin   [2x] Keluar' : '[SWIPE] Radar   [1x] Pick Coin   [2x] Exit'),
  ]

  return lines.join('\n')
}
