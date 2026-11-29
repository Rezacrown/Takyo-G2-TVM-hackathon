import { measureTextWrap } from '@evenrealities/pretext'
import { describe, expect, it } from 'vitest'
import { classifyEvenHubEvent } from '../src/g2/events.ts'
import { G2_MAX_CONTENT_WIDTH_PX, renderRadarHud } from '../src/g2/renderer.ts'
import {
  createInitialHudState,
  reduceHudEvent,
  selectActiveNarrative,
  updateHudPreferences,
  updateHudRadar,
} from '../src/g2/state-machine.ts'
import {
  createDefaultPreferences,
  NARRATIVE_CATALOG,
  toggleNarrativeToken,
  togglePinnedNarrative,
} from '../src/shared/catalog.ts'
import type { NarrativeSnapshot, RadarResponse } from '../src/shared/types.ts'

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
  }
}

describe('G2 HUD State Machine & Renderer Seam', () => {
  it('resolves protobuf zero-omitted CLICK_EVENT inside non-null envelopes and checks DOUBLE_CLICK_EVENT first', () => {
    // Protobuf omits eventType=0 (CLICK_EVENT), arriving as undefined inside a non-null envelope
    expect(classifyEvenHubEvent({ sysEvent: {} })).toBe('tap')
    expect(classifyEvenHubEvent({ textEvent: { eventType: undefined } })).toBe('tap')
    // Absent envelopes must NOT trigger a click
    expect(classifyEvenHubEvent({})).toBe('ignore')

    // DOUBLE_CLICK_EVENT (3) takes precedence over CLICK_EVENT (0 / undefined)
    expect(
      classifyEvenHubEvent({
        sysEvent: { eventType: 3 },
        textEvent: {},
      }),
    ).toBe('double-tap')

    // FOREGROUND_EXIT_EVENT (5) must NOT trigger teardown; SYSTEM_EXIT (7) & ABNORMAL_EXIT (6) must
    expect(classifyEvenHubEvent({ sysEvent: { eventType: 5 } })).toBe('ignore')
    expect(classifyEvenHubEvent({ sysEvent: { eventType: 7 } })).toBe('teardown')
    expect(classifyEvenHubEvent({ sysEvent: { eventType: 6 } })).toBe('teardown')
  })

  it('cycles only Pinned Narratives on Swipe Up/Down and emits shutdown on root 2x Tap', () => {
    const prefs = createDefaultPreferences()
    let state = createInitialHudState(prefs)
    state = updateHudRadar(state, makeSampleRadar())

    // Default pinned narratives: ai-agents, ton-l1, depin, defi, memes (5 of 8)
    expect(selectActiveNarrative(state)?.id).toBe('ai-agents')

    // Swipe down advances to ton-l1
    let step = reduceHudEvent(state, 'swipe-down')
    state = step.state
    expect(step.effect).toBe('render')
    expect(selectActiveNarrative(state)?.id).toBe('ton-l1')

    // Swipe up returns to ai-agents, swipe up again wraps to memes (last pinned)
    state = reduceHudEvent(state, 'swipe-up').state
    expect(selectActiveNarrative(state)?.id).toBe('ai-agents')
    state = reduceHudEvent(state, 'swipe-up').state
    expect(selectActiveNarrative(state)?.id).toBe('memes')

    // 1x Tap cycles lead token within active Narrative
    expect(state.activeTokenIndex).toBe(0)
    const tapStep = reduceHudEvent(state, 'tap')
    state = tapStep.state
    expect(tapStep.effect).toBe('render')
    expect(state.activeTokenIndex).toBe(1)

    // 2x Tap on root Narrative Radar screen emits shutdown effect (shutDownPageContainer(1))
    const exitStep = reduceHudEvent(state, 'double-tap')
    expect(exitStep.effect).toBe('shutdown')
  })

  it('enforces 1-5 Pinned Narratives limit and reflects token visibility changes (including 4th token panning) immediately on G2 HUD', () => {
    let prefs = createDefaultPreferences()

    // Already at 5 pinned -> attempting to pin a 6th fails cleanly
    const sixthAttempt = togglePinnedNarrative(prefs, 'rwa')
    expect(sixthAttempt.changed).toBe(false)
    expect(sixthAttempt.reason).toBe('max-limit')

    // Unpin 4 Narratives down to 1 -> attempting to unpin the last one fails cleanly
    for (const id of ['ton-l1', 'depin', 'defi', 'memes'] as const) {
      const res = togglePinnedNarrative(prefs, id)
      expect(res.changed).toBe(true)
      prefs = res.next
    }
    expect(prefs.pinnedNarrativeIds).toEqual(['ai-agents'])
    const lastUnpin = togglePinnedNarrative(prefs, 'ai-agents')
    expect(lastUnpin.changed).toBe(false)
    expect(lastUnpin.reason).toBe('min-limit')

    // Enable 4th token NEAR alongside TAO, VIRTUAL, FET -> 1x Tap pans sliding window to NEAR
    prefs = toggleNarrativeToken(prefs, 'ai-agents', 'NEAR').next
    let state = createInitialHudState(prefs)
    state = updateHudRadar(state, makeSampleRadar())
    state = updateHudPreferences(state, prefs)

    state = reduceHudEvent(state, 'tap').state // VIRTUAL
    state = reduceHudEvent(state, 'tap').state // FET -> window pans to [VIRTUAL, FET, NEAR]
    state = reduceHudEvent(state, 'tap').state // NEAR
    expect(renderRadarHud(state)).toContain('>NEAR')

    // Toggle FET off -> only TAO, VIRTUAL, NEAR remain visible
    prefs = toggleNarrativeToken(prefs, 'ai-agents', 'FET').next
    state = updateHudPreferences(state, prefs)
    const hudText = renderRadarHud(state)
    expect(hudText).toContain('TAO')
    expect(hudText).toContain('VIRTUAL')
    expect(hudText).toContain('NEAR')
    expect(hudText).not.toContain('FET')
  })

  it('renders a pixel-fitted <= 5 line monochrome HUD with Unicode bar and zero emoji', () => {
    let state = createInitialHudState(createDefaultPreferences())
    state = updateHudRadar(state, makeSampleRadar())

    const hudText = renderRadarHud(state)
    const lines = hudText.split('\n')

    expect(lines.length).toBeLessThanOrEqual(5)
    expect(lines.length).toBe(5)
    // Unicode sentiment bar characters (LVGL-verified █ and ▒)
    expect(hudText).toMatch(/[█▒░]{5,}/)
    // Zero emoji codepoints
    expect(hudText).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u)

    // Verify LVGL pixel wrapping via @evenrealities/pretext stays within 5 lines at 560px
    const measured = measureTextWrap(hudText, G2_MAX_CONTENT_WIDTH_PX)
    expect(measured.lineCount).toBeLessThanOrEqual(5)
    expect(measured.height).toBeLessThanOrEqual(272)
  })

  it('persists custom USD quick-order notional within safe bounds and renders it on the G2 HUD', async () => {
    const { sanitizePreferences } = await import('../src/shared/catalog.ts')

    const customPrefs = sanitizePreferences({ defaultNotionalUsd: 375 })
    expect(customPrefs.defaultNotionalUsd).toBe(375)
    expect(sanitizePreferences({ defaultNotionalUsd: 4 }).defaultNotionalUsd).toBe(10)
    expect(sanitizePreferences({ defaultNotionalUsd: 5000 }).defaultNotionalUsd).toBe(1000)

    let state = createInitialHudState(customPrefs)
    state = updateHudRadar(state, makeSampleRadar())
    expect(renderRadarHud(state)).toContain('$375 OKX')
  })
})
