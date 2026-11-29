import { measureTextWrap } from '@evenrealities/pretext'
import { describe, expect, it } from 'vitest'
import { classifyEvenHubEvent } from '../src/g2/events.ts'
import { G2_MAX_CONTENT_WIDTH_PX, renderRadarHud } from '../src/g2/renderer.ts'
import {
  applyTradeReceipt,
  createInitialHudState,
  openConfirmGate,
  reduceHudEvent,
  selectActiveNarrative,
  updateHudPreferences,
  updateHudRadar,
  updateHudSession,
} from '../src/g2/state-machine.ts'
import {
  createDefaultPreferences,
  NARRATIVE_CATALOG,
  sanitizePreferences,
  toggleNarrativeToken,
  togglePinnedNarrative,
} from '../src/shared/catalog.ts'
import type { NarrativeSnapshot, RadarResponse, SessionResponse } from '../src/shared/types.ts'

function makeSampleRadar(): RadarResponse {
  const narratives: NarrativeSnapshot[] = NARRATIVE_CATALOG.map((def, idx) => ({
    id: def.id,
    name: def.name,
    shortName: def.shortName,
    description: def.description.en,
    sentimentScore: 76 - idx * 5,
    sentimentDirection: idx <= 2 ? 'BULL' : idx <= 5 ? 'NEUTRAL' : 'BEAR',
    driver: `${def.symbols[0]} leads sector rotation with rising live OKX volume and strong funding momentum across perpetual swaps`,
    avgChange24hPct: 5.2 - idx * 1.4,
    avgFundingRate: 0.00018,
    tokens: def.symbols.map((symbol, symIdx) => ({
      symbol,
      instId: `${symbol}-USDT-SWAP`,
      price: 100 + idx * 10 + symIdx * 3.25,
      open24h: 96 + idx * 10 + symIdx * 3.25,
      change24hPct: 4.5 - symIdx * 1.1,
      volume24hUsd: 2_500_000,
      fundingRate: 0.00018,
      timestamp: '2026-11-28T10:00:00.000Z',
    })),
    news: [],
    newsSentiment: {
      direction: 'NEUTRAL',
      bullishCount: 0,
      bearishCount: 0,
      neutralCount: 0,
      totalCount: 0,
    },
  }))

  return {
    lang: 'en',
    updatedAt: '2026-11-28T10:00:00.000Z',
    sentimentSource: 'deterministic',
    rssCacheTimestamp: '2026-11-28T10:00:00.000Z',
    rssHealthyFeeds: 4,
    rssFeedCount: 4,
    narratives,
    triggeredAlerts: [],
  }
}

function makeSampleSession(): SessionResponse {
  return {
    configured: true,
    updatedAt: '2026-11-28T10:00:00.000Z',
    account: {
      totalEquityUsd: 10_250.45,
      availableUsd: 8_400.1,
      unrealizedPnlUsd: 145.35,
      marginRatio: 12.5,
    },
    positions: [
      {
        instId: 'SOL-USDT-SWAP',
        symbol: 'SOL',
        side: 'long',
        posSide: 'net',
        contracts: 4,
        notionalUsd: 400,
        entryPrice: 96.5,
        markPrice: 100,
        unrealizedPnlUsd: 14,
        unrealizedPnlPct: 14.5,
        liquidationPrice: 72.1,
        leverage: 5,
        marginUsd: 80,
        mgnMode: 'isolated',
        updatedAt: '2026-11-28T10:00:00.000Z',
      },
    ],
  }
}

describe('G2 HUD State Machine & Renderer Seam', () => {
  it('resolves protobuf zero-omitted CLICK_EVENT inside non-null envelopes and checks DOUBLE_CLICK_EVENT first', () => {
    expect(classifyEvenHubEvent({ sysEvent: {} })).toBe('tap')
    expect(classifyEvenHubEvent({ textEvent: { eventType: undefined } })).toBe('tap')
    expect(classifyEvenHubEvent({})).toBe('ignore')

    expect(
      classifyEvenHubEvent({
        sysEvent: { eventType: 3 },
        textEvent: {},
      }),
    ).toBe('double-tap')

    expect(classifyEvenHubEvent({ sysEvent: { eventType: 5 } })).toBe('ignore')
    expect(classifyEvenHubEvent({ sysEvent: { eventType: 7 } })).toBe('teardown')
    expect(classifyEvenHubEvent({ sysEvent: { eventType: 6 } })).toBe('teardown')
  })

  it('cycles only Pinned Narratives on Swipe Up/Down and emits shutdown on root 2x Tap', () => {
    const prefs = createDefaultPreferences()
    let state = createInitialHudState(prefs)
    state = updateHudRadar(state, makeSampleRadar())

    expect(selectActiveNarrative(state)?.id).toBe('ai-agents')

    let step = reduceHudEvent(state, 'swipe-down')
    state = step.state
    expect(step.effect).toBe('render')
    expect(selectActiveNarrative(state)?.id).toBe('ton-l1')

    state = reduceHudEvent(state, 'swipe-up').state
    expect(selectActiveNarrative(state)?.id).toBe('ai-agents')
    state = reduceHudEvent(state, 'swipe-up').state
    expect(selectActiveNarrative(state)?.id).toBe('memes')

    // 2x Tap on root Narrative Radar screen emits shutdown effect (shutDownPageContainer(1))
    const exitStep = reduceHudEvent(state, 'double-tap')
    expect(exitStep.effect).toBe('shutdown')
  })

  it('routes Narrative -> Select Coin (any coin) -> Vertical Quick Actions -> Confirm Gate and Trading Session risk menu', () => {
    let state = createInitialHudState(createDefaultPreferences())
    state = updateHudRadar(state, makeSampleRadar())
    state = updateHudSession(state, makeSampleSession())

    // 1x Tap on Root Narrative Radar opens vertical Select Coin screen
    let step = reduceHudEvent(state, 'tap')
    state = step.state
    expect(state.screen).toBe('token-select')
    const selectCoinHud = renderRadarHud(state)
    expect(selectCoinHud).toContain('SELECT COIN')
    expect(selectCoinHud).toContain('> NEAR')
    expect(selectCoinHud).toContain('  KAITO')

    // Swipe Down in Select Coin highlights 2nd coin (KAITO), then 1x Tap opens vertical Quick Actions for KAITO
    state = reduceHudEvent(state, 'swipe-down').state
    expect(renderRadarHud(state)).toContain('> KAITO')
    step = reduceHudEvent(state, 'tap')
    state = step.state
    expect(state.screen).toBe('quick-actions')
    const quickHud = renderRadarHud(state)
    expect(quickHud).toContain('ACTIONS · KAITO')
    expect(quickHud).toContain('> LONG $250')
    expect(quickHud).toContain('  SHORT $250')

    // 1x Tap on LONG $250 opens Confirm Gate for KAITO (NEVER executes immediately)
    step = reduceHudEvent(state, 'tap')
    state = step.state
    expect(step.effect).toBe('render')
    expect(state.screen).toBe('confirm-gate')
    const confirmText = renderRadarHud(state)
    expect(confirmText).toContain('DEMO ONLY')
    expect(confirmText).toContain('KAITO')
    expect(confirmText).toContain('CONFIRM')

    // 2x Tap on Confirm Gate cancels safely back 1 level to Quick Actions (preserving KAITO!)
    step = reduceHudEvent(state, 'double-tap')
    state = step.state
    expect(step.effect).toBe('render')
    expect(state.screen).toBe('quick-actions')
    expect(renderRadarHud(state)).toContain('ACTIONS · KAITO')

    // Swipe Down -> SHORT $250 -> Confirm Gate -> 1x Tap emits execute-trade with confirmed: true for KAITO
    state = reduceHudEvent(state, 'swipe-down').state // SHORT $250
    state = reduceHudEvent(state, 'tap').state // confirm-gate
    const execStep = reduceHudEvent(state, 'tap')
    state = execStep.state
    expect(execStep.effect).toBe('execute-trade')
    expect(execStep.executeRequest).toEqual({
      confirmed: true,
      action: 'open_order',
      symbol: 'KAITO',
      side: 'short',
      notionalUsd: 250,
      stopLossPct: 3,
    })

    // Applying receipt displays FILLED #<ordId>
    state = applyTradeReceipt(state, {
      ok: true,
      configured: true,
      action: 'open_order',
      symbol: 'KAITO',
      ordId: '55443322',
      message: 'FILLED #55443322 · SHORT KAITO ($250)',
    })
    expect(renderRadarHud(state)).toContain('55443322')

    // Tap Done returns to Trading Session where vertical position risk actions also pass through Confirm Gate
    state = reduceHudEvent(state, 'tap').state
    expect(state.screen).toBe('trading-session')
    expect(renderRadarHud(state)).toContain('SOL')

    // 1x Tap opens vertical position risk menu (CLOSE 50%, CLOSE ALL, ADD +$500 MARGIN)
    state = reduceHudEvent(state, 'tap').state
    const riskHud = renderRadarHud(state)
    expect(riskHud).toContain('> CLOSE 50%')
    expect(riskHud).toContain('  CLOSE ALL')
    expect(riskHud).toContain('  ADD +$500 MARGIN')
    // Swipe Down twice -> ADD +$500 MARGIN -> 1x Tap routes to Confirm Gate
    state = reduceHudEvent(state, 'swipe-down').state // CLOSE ALL
    state = reduceHudEvent(state, 'swipe-down').state // ADD +$500 MARGIN
    state = reduceHudEvent(state, 'tap').state // confirm-gate
    expect(state.screen).toBe('confirm-gate')
    const marginExec = reduceHudEvent(state, 'tap')
    expect(marginExec.effect).toBe('execute-trade')
    expect(marginExec.executeRequest).toEqual({
      confirmed: true,
      action: 'add_margin',
      symbol: 'SOL',
      amountUsd: 500,
    })

    // 2x Tap from Confirm Gate -> Trading Session -> 2x Tap -> Root Narrative Radar
    state = openConfirmGate(
      state,
      {
        action: 'close_position',
        symbol: 'SOL',
        closePct: 50,
        summaryLine: 'CLOSE 50% SOL',
        detailLine: 'REDUCE-ONLY MARKET',
      },
      'trading-session',
    )
    state = reduceHudEvent(state, 'double-tap').state // back to trading-session
    expect(state.screen).toBe('trading-session')
    state = reduceHudEvent(state, 'double-tap').state // back to narrative-radar
    expect(state.screen).toBe('narrative-radar')

    // 2x Tap back-chain: Quick Actions -> Select Coin -> Narrative Radar
    state = reduceHudEvent(state, 'tap').state // token-select
    state = reduceHudEvent(state, 'tap').state // quick-actions
    state = reduceHudEvent(state, 'double-tap').state // back to token-select
    expect(state.screen).toBe('token-select')
    state = reduceHudEvent(state, 'double-tap').state // back to narrative-radar
    expect(state.screen).toBe('narrative-radar')
  })

  it('enforces 1-5 Pinned Narratives limit, migrates retired symbols, and reflects token toggles on G2 HUD', () => {
    const migrated = sanitizePreferences({
      enabledTokensByNarrative: {
        'ai-agents': ['TAO', 'VIRTUAL', 'FET'],
        gaming: ['IMX', 'GALA', 'AXS'],
      },
    })
    expect(migrated.enabledTokensByNarrative['ai-agents']).toEqual(['NEAR', 'KAITO', 'ACT'])
    expect(migrated.enabledTokensByNarrative.gaming).toEqual(['IMX', 'AXS', 'SAND'])

    let prefs = createDefaultPreferences()

    const sixthAttempt = togglePinnedNarrative(prefs, 'rwa')
    expect(sixthAttempt.changed).toBe(false)
    expect(sixthAttempt.reason).toBe('max-limit')

    for (const id of ['ton-l1', 'depin', 'defi', 'memes'] as const) {
      const res = togglePinnedNarrative(prefs, id)
      expect(res.changed).toBe(true)
      prefs = res.next
    }
    expect(prefs.pinnedNarrativeIds).toEqual(['ai-agents'])
    const lastUnpin = togglePinnedNarrative(prefs, 'ai-agents')
    expect(lastUnpin.changed).toBe(false)
    expect(lastUnpin.reason).toBe('min-limit')

    prefs = toggleNarrativeToken(prefs, 'ai-agents', 'ACT').next
    prefs = toggleNarrativeToken(prefs, 'ai-agents', 'AI16Z').next

    let state = createInitialHudState(prefs)
    state = updateHudRadar(state, makeSampleRadar())
    state = updateHudPreferences(state, prefs)

    const hudText = renderRadarHud(state)
    expect(hudText).toContain('NEAR')
    expect(hudText).toContain('KAITO')
    expect(hudText).toContain('AI16Z')
    expect(hudText).not.toContain('ACT')
  })

  it('renders every G2 screen cleanly within <= 9 lines and <= 272px LVGL height with zero emoji', () => {
    const customPrefs = sanitizePreferences({
      defaultNotionalUsd: 375,
      enabledTokensByNarrative: {
        'ai-agents': ['NEAR', 'KAITO', 'ACT', 'AI16Z'],
      },
    })
    expect(customPrefs.defaultNotionalUsd).toBe(375)
    expect(sanitizePreferences({ defaultNotionalUsd: 4 }).defaultNotionalUsd).toBe(10)
    expect(sanitizePreferences({ defaultNotionalUsd: 5000 }).defaultNotionalUsd).toBe(1000)

    let state = createInitialHudState(customPrefs)
    state = updateHudRadar(state, makeSampleRadar())
    state = updateHudSession(state, makeSampleSession())

    const screensToVerify: string[] = [renderRadarHud(state)] // 1. narrative-radar (with 4 vertical coins)
    expect(screensToVerify[0]).toContain('$375 OKX')
    expect(screensToVerify[0]).toMatch(/[█▒]{5,}/)

    state = reduceHudEvent(state, 'tap').state // 2. token-select (4 coins + TRADING SESSION)
    expect(state.screen).toBe('token-select')
    screensToVerify.push(renderRadarHud(state))

    state = reduceHudEvent(state, 'tap').state // 3. quick-actions
    expect(state.screen).toBe('quick-actions')
    screensToVerify.push(renderRadarHud(state))

    state = reduceHudEvent(state, 'tap').state // 4. confirm-gate
    expect(state.screen).toBe('confirm-gate')
    screensToVerify.push(renderRadarHud(state))

    state = reduceHudEvent(state, 'double-tap').state // back to quick-actions
    state = reduceHudEvent(state, 'swipe-down').state // SHORT
    state = reduceHudEvent(state, 'swipe-down').state // SET ALERT
    state = reduceHudEvent(state, 'swipe-down').state // TRADING SESSION
    state = reduceHudEvent(state, 'tap').state // 5. trading-session
    expect(state.screen).toBe('trading-session')
    screensToVerify.push(renderRadarHud(state))

    state = reduceHudEvent(state, 'tap').state // 6. trading-session vertical risk menu
    screensToVerify.push(renderRadarHud(state))

    state = reduceHudEvent(state, 'long-press').state // 7. voice-capture
    expect(state.screen).toBe('voice-capture')
    screensToVerify.push(renderRadarHud(state))

    for (const screenText of screensToVerify) {
      const lines = screenText.split('\n')
      expect(lines.length).toBeLessThanOrEqual(9)
      expect(screenText).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u)
      const measured = measureTextWrap(screenText, G2_MAX_CONTENT_WIDTH_PX)
      expect(measured.lineCount).toBeLessThanOrEqual(9)
      expect(measured.height).toBeLessThanOrEqual(272)
    }
  })

  it('handles Hold-to-Speak Voice Capture -> Confirm Gate and Price Alert Interrupt 1x Act / 2x Dismiss', async () => {
    const { applyTriggeredAlerts, applyVoiceIntent } = await import('../src/g2/state-machine.ts')

    let state = createInitialHudState(createDefaultPreferences())
    state = updateHudRadar(state, makeSampleRadar())

    // 1. Long-press starts G2 mic; double-tap cancels and closes hardware mic
    const cancelStart = reduceHudEvent(state, 'long-press')
    expect(cancelStart.effect).toBe('start-mic')
    const cancelVoice = reduceHudEvent(cancelStart.state, 'double-tap')
    expect(cancelVoice.effect).toBe('stop-mic-cancel')
    expect(cancelVoice.state.screen).toBe('narrative-radar')

    // Long-press -> long-press release submits audio
    const startStep = reduceHudEvent(cancelVoice.state, 'long-press')
    state = startStep.state
    expect(startStep.effect).toBe('start-mic')
    expect(state.screen).toBe('voice-capture')
    expect(renderRadarHud(state)).toContain('LISTENING...')

    const releaseStep = reduceHudEvent(state, 'long-press-release')
    state = releaseStep.state
    expect(releaseStep.effect).toBe('stop-mic-submit')
    expect(renderRadarHud(state)).toContain('THINKING...')

    // 2. Voice Intent proposal routes straight to Confirm Gate
    state = applyVoiceIntent(state, {
      ok: true,
      configured: true,
      source: 'groq',
      transcript: 'Alert SOL above 120',
      tool: 'propose_price_alert',
      proposal: {
        action: 'set_alert',
        symbol: 'SOL',
        alertCondition: 'above',
        alertTargetPrice: 120,
        transcript: 'Alert SOL above 120',
        summaryLine: 'SET ALERT SOL ABOVE $120.00',
        detailLine: 'LIVE $110.00 | G2 INTERRUPT',
      },
      message: 'Ready on Confirm Gate',
    })
    expect(state.screen).toBe('confirm-gate')
    expect(renderRadarHud(state)).toContain('SET ALERT SOL ABOVE $120.00')

    // 1x Tap on Confirm Gate emits create-alert (without movePct on an above alert)
    const armStep = reduceHudEvent(state, 'tap')
    expect(armStep.effect).toBe('create-alert')
    expect(armStep.alertRequest).toEqual({
      symbol: 'SOL',
      condition: 'above',
      targetPrice: 120,
    })

    // 3. Triggered Price Alert raises interrupt banner; 1x Tap acknowledges and jumps to Quick Actions for SOL
    state = createInitialHudState(createDefaultPreferences())
    state = updateHudRadar(state, makeSampleRadar())
    state = applyTriggeredAlerts(state, [
      {
        id: 'al_sol_1',
        symbol: 'SOL',
        instId: 'SOL-USDT-SWAP',
        condition: 'above',
        targetPrice: 120,
        movePct: null,
        baselinePrice: 110,
        upperTargetPrice: 120,
        lowerTargetPrice: null,
        currentPrice: 121.5,
        distancePct: -1.2,
        status: 'triggered',
        createdAt: '2026-11-28T10:00:00.000Z',
        triggeredAt: '2026-11-28T10:05:00.000Z',
        triggeredPrice: 121.5,
      },
    ])
    expect(state.screen).toBe('alert-interrupt')
    const alertHud = renderRadarHud(state)
    expect(alertHud).toContain('ALERT HIT')
    expect(alertHud).toContain('SOL')
    const alertMeasured = measureTextWrap(alertHud, G2_MAX_CONTENT_WIDTH_PX)
    expect(alertMeasured.lineCount).toBeLessThanOrEqual(9)
    expect(alertMeasured.height).toBeLessThanOrEqual(272)

    const actStep = reduceHudEvent(state, 'tap')
    expect(actStep.effect).toBe('ack-alert')
    expect(actStep.ackAlertId).toBe('al_sol_1')
    expect(actStep.state.screen).toBe('quick-actions')
    expect(renderRadarHud(actStep.state)).toContain('ACTIONS · SOL')
  })
})
