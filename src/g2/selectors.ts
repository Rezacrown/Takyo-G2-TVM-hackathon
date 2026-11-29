import type {
  DemoPosition,
  NarrativeId,
  NarrativeSnapshot,
  PriceAlert,
  RadarResponse,
  SessionResponse,
  TokenQuote,
  TradeExecuteResponse,
  TradeProposal,
  TraderPreferences,
  VoiceIntentResponse,
} from '../shared/types.ts'
import type { G2HudState } from './types.ts'

export function createInitialHudState(preferences: TraderPreferences): G2HudState {
  return {
    screen: 'narrative-radar',
    preferences,
    radar: null,
    radarError: null,
    session: null,
    activePinnedIndex: 0,
    activeTokenIndex: 0,
    overrideLeadSymbol: null,
    quickActionIndex: 0,
    sessionPositionIndex: 0,
    sessionActionOpen: false,
    sessionActionIndex: 0,
    pendingProposal: null,
    confirmReturnScreen: 'narrative-radar',
    confirmStatus: 'pending',
    confirmReceipt: null,
    voicePhase: 'listening',
    voiceReturnScreen: 'narrative-radar',
    activeAlert: null,
    alertReturnScreen: 'narrative-radar',
    dismissedAlertIds: [],
    noticeLine: null,
    lastGesture: 'ready',
  }
}

export function getPinnedNarratives(state: G2HudState): NarrativeSnapshot[] {
  if (!state.radar) return []
  const byId = new Map(state.radar.narratives.map(item => [item.id, item]))
  const pinned: NarrativeSnapshot[] = []
  for (const id of state.preferences.pinnedNarrativeIds) {
    const found = byId.get(id)
    if (found) pinned.push(found)
  }
  return pinned
}

export function getWrappedPinnedIndex(state: G2HudState, pinnedLength: number): number {
  if (pinnedLength <= 0) return 0
  return ((state.activePinnedIndex % pinnedLength) + pinnedLength) % pinnedLength
}

export function selectActiveNarrative(state: G2HudState): NarrativeSnapshot | null {
  const pinned = getPinnedNarratives(state)
  if (pinned.length === 0) return null
  return pinned[getWrappedPinnedIndex(state, pinned.length)] ?? null
}

export function selectVisibleTokens(state: G2HudState, narrative: NarrativeSnapshot): TokenQuote[] {
  const enabled = state.preferences.enabledTokensByNarrative[narrative.id]
  if (!enabled || enabled.length === 0) return narrative.tokens.slice(0, 3)
  const enabledSet = new Set(enabled)
  const filtered = narrative.tokens.filter(token => enabledSet.has(token.symbol))
  return filtered.length > 0 ? filtered : narrative.tokens.slice(0, 3)
}

export function selectLeadToken(state: G2HudState): TokenQuote | null {
  if (state.overrideLeadSymbol && state.radar) {
    for (const narrative of state.radar.narratives) {
      const found = narrative.tokens.find(t => t.symbol === state.overrideLeadSymbol)
      if (found) return found
    }
  }
  const active = selectActiveNarrative(state)
  if (!active) return null
  const visible = selectVisibleTokens(state, active)
  if (visible.length === 0) return null
  const idx =
    state.activeTokenIndex >= 0 && state.activeTokenIndex < visible.length
      ? state.activeTokenIndex
      : 0
  return visible[idx] ?? visible[0] ?? null
}

export function selectActivePosition(state: G2HudState): DemoPosition | null {
  const positions = state.session?.positions ?? []
  if (positions.length === 0) return null
  const idx = ((state.sessionPositionIndex % positions.length) + positions.length) % positions.length
  return positions[idx] ?? null
}

export function applyTriggeredAlerts(state: G2HudState, alerts: readonly PriceAlert[]): G2HudState {
  if (
    state.screen === 'voice-capture' ||
    (state.screen === 'confirm-gate' && state.confirmStatus === 'executing') ||
    state.screen === 'alert-interrupt'
  ) {
    return state
  }

  const nextAlert = alerts.find(
    a => a.status === 'triggered' && !state.dismissedAlertIds.includes(a.id),
  )
  if (!nextAlert) return state

  const returnScreen: 'narrative-radar' | 'trading-session' =
    state.screen === 'trading-session' ? 'trading-session' : 'narrative-radar'

  return {
    ...state,
    screen: 'alert-interrupt',
    activeAlert: nextAlert,
    alertReturnScreen: returnScreen,
    lastGesture: 'alert-hit',
  }
}

export function updateHudRadar(
  state: G2HudState,
  radar: RadarResponse | null,
  radarError: string | null = null,
): G2HudState {
  const pinnedCount = Math.max(1, state.preferences.pinnedNarrativeIds.length)
  const clampedPinnedIndex = Math.min(state.activePinnedIndex, pinnedCount - 1)
  const next: G2HudState = {
    ...state,
    radar,
    radarError,
    activePinnedIndex: Math.max(0, clampedPinnedIndex),
  }

  if (radar?.triggeredAlerts && radar.triggeredAlerts.length > 0) {
    return applyTriggeredAlerts(next, radar.triggeredAlerts)
  }
  return next
}

export function updateHudSession(state: G2HudState, session: SessionResponse | null): G2HudState {
  const count = session?.positions.length ?? 0
  const clampedPosIdx = count > 0 ? Math.min(state.sessionPositionIndex, count - 1) : 0
  return {
    ...state,
    session,
    sessionPositionIndex: Math.max(0, clampedPosIdx),
    sessionActionOpen: count > 0 ? state.sessionActionOpen : false,
  }
}

export function updateHudPreferences(state: G2HudState, preferences: TraderPreferences): G2HudState {
  const currentActiveId = state.preferences.pinnedNarrativeIds[state.activePinnedIndex]
  const nextIndex = currentActiveId ? preferences.pinnedNarrativeIds.indexOf(currentActiveId) : -1
  const activePinnedIndex =
    nextIndex >= 0
      ? nextIndex
      : Math.min(state.activePinnedIndex, Math.max(0, preferences.pinnedNarrativeIds.length - 1))

  return { ...state, preferences, activePinnedIndex, activeTokenIndex: 0 }
}

export function focusPinnedNarrative(state: G2HudState, narrativeId: NarrativeId): G2HudState {
  const index = state.preferences.pinnedNarrativeIds.indexOf(narrativeId)
  if (index < 0) return state
  return {
    ...state,
    screen: 'narrative-radar',
    activePinnedIndex: index,
    activeTokenIndex: 0,
    overrideLeadSymbol: null,
    noticeLine: null,
    lastGesture: 'focus',
  }
}

export function openConfirmGate(
  state: G2HudState,
  proposal: TradeProposal,
  returnScreen: G2HudState['confirmReturnScreen'] = 'narrative-radar',
): G2HudState {
  return {
    ...state,
    screen: 'confirm-gate',
    pendingProposal: proposal,
    confirmReturnScreen: returnScreen,
    confirmStatus: 'pending',
    confirmReceipt: null,
    noticeLine: null,
    sessionActionOpen: false,
  }
}

export function applyTradeReceipt(
  state: G2HudState,
  response: TradeExecuteResponse,
): G2HudState {
  return {
    ...state,
    session: response.session ?? state.session,
    confirmStatus: response.ok ? 'done' : 'error',
    confirmReceipt: response.message,
  }
}

export function applyAlertReceipt(
  state: G2HudState,
  result: { ok: boolean; message: string },
): G2HudState {
  return {
    ...state,
    confirmStatus: result.ok ? 'done' : 'error',
    confirmReceipt: result.message,
  }
}

export function applyVoiceIntent(state: G2HudState, intent: VoiceIntentResponse): G2HudState {
  const returnScreen = state.voiceReturnScreen
  if (!intent.ok) {
    return { ...state, screen: returnScreen, noticeLine: intent.message }
  }
  if (intent.switchView) {
    if (intent.switchView.view === 'session') {
      return {
        ...state,
        screen: 'trading-session',
        sessionPositionIndex: 0,
        sessionActionOpen: false,
        noticeLine: null,
      }
    }
    const idx =
      intent.switchView.view === 'narrative' && intent.switchView.narrativeId
        ? state.preferences.pinnedNarrativeIds.indexOf(intent.switchView.narrativeId)
        : -1
    return {
      ...state,
      screen: 'narrative-radar',
      activePinnedIndex: idx >= 0 ? idx : state.activePinnedIndex,
      overrideLeadSymbol: null,
      noticeLine: null,
    }
  }
  if (intent.proposal) {
    return openConfirmGate(state, intent.proposal, returnScreen)
  }
  return { ...state, screen: returnScreen, noticeLine: intent.message }
}
