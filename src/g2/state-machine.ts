import type {
  CreateAlertRequest,
  DemoPosition,
  NarrativeId,
  NarrativeSnapshot,
  PriceAlert,
  RadarResponse,
  SessionResponse,
  TokenQuote,
  TradeExecuteRequest,
  TradeExecuteResponse,
  TradeProposal,
  TraderPreferences,
  VoiceIntentResponse,
} from '../shared/types.ts'
import type { HudGesture } from './events.ts'

export type HudScreen =
  | 'narrative-radar'
  | 'quick-actions'
  | 'confirm-gate'
  | 'trading-session'
  | 'voice-capture'
  | 'alert-interrupt'

export type HudEffect =
  | 'none'
  | 'render'
  | 'shutdown'
  | 'teardown'
  | 'execute-trade'
  | 'create-alert'
  | 'ack-alert'
  | 'start-mic'
  | 'stop-mic-submit'
  | 'stop-mic-cancel'

export type ConfirmStatus = 'pending' | 'executing' | 'done' | 'error'
export type VoicePhase = 'listening' | 'thinking'

export type HudLastGesture =
  | 'ready'
  | 'swipe-up'
  | 'swipe-down'
  | 'tap'
  | '2x-exit'
  | '2x-back'
  | 'hold-voice'
  | 'release-voice'
  | 'alert-hit'
  | 'focus'
  | 'exit'

export interface G2HudState {
  screen: HudScreen
  preferences: TraderPreferences
  radar: RadarResponse | null
  radarError: string | null
  session: SessionResponse | null
  activePinnedIndex: number
  activeTokenIndex: number
  overrideLeadSymbol: string | null
  quickActionIndex: number
  sessionPositionIndex: number
  sessionActionOpen: boolean
  sessionActionIndex: number
  pendingProposal: TradeProposal | null
  confirmReturnScreen: 'narrative-radar' | 'trading-session'
  confirmStatus: ConfirmStatus
  confirmReceipt: string | null
  voicePhase: VoicePhase
  voiceReturnScreen: 'narrative-radar' | 'trading-session'
  activeAlert: PriceAlert | null
  alertReturnScreen: 'narrative-radar' | 'trading-session'
  dismissedAlertIds: string[]
  noticeLine: string | null
  lastGesture: HudLastGesture
}

export interface HudTransition {
  state: G2HudState
  effect: HudEffect
  executeRequest?: TradeExecuteRequest
  alertRequest?: CreateAlertRequest
  ackAlertId?: string
}

export const QUICK_ACTION_COUNT = 4
export const POSITION_ACTION_COUNT = 3
export const DEFAULT_STOP_LOSS_PCT = 3
export const DEFAULT_ADD_MARGIN_USD = 500
export const DEFAULT_ALERT_MOVE_PCT = 3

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
  if (!enabled || enabled.length === 0) {
    return narrative.tokens.slice(0, 3)
  }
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
  return visible[state.activeTokenIndex % visible.length] ?? visible[0] ?? null
}

export function selectActivePosition(state: G2HudState): DemoPosition | null {
  const positions = state.session?.positions ?? []
  if (positions.length === 0) return null
  const idx = ((state.sessionPositionIndex % positions.length) + positions.length) % positions.length
  return positions[idx] ?? null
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

export function applyTriggeredAlerts(state: G2HudState, alerts: readonly PriceAlert[]): G2HudState {
  // Never interrupt an active executing Confirm Gate or live Voice Capture.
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
  const nextIndex = currentActiveId
    ? preferences.pinnedNarrativeIds.indexOf(currentActiveId)
    : -1
  const activePinnedIndex =
    nextIndex >= 0
      ? nextIndex
      : Math.min(state.activePinnedIndex, Math.max(0, preferences.pinnedNarrativeIds.length - 1))

  return {
    ...state,
    preferences,
    activePinnedIndex,
    activeTokenIndex: 0,
  }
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
  returnScreen: 'narrative-radar' | 'trading-session' = 'narrative-radar',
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
  const nextSession = response.session ?? state.session
  return {
    ...state,
    session: nextSession,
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
    return {
      ...state,
      screen: returnScreen,
      noticeLine: intent.message,
    }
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
    if (intent.switchView.view === 'narrative' && intent.switchView.narrativeId) {
      const idx = state.preferences.pinnedNarrativeIds.indexOf(intent.switchView.narrativeId)
      return {
        ...state,
        screen: 'narrative-radar',
        activePinnedIndex: idx >= 0 ? idx : state.activePinnedIndex,
        overrideLeadSymbol: null,
        noticeLine: null,
      }
    }
    return {
      ...state,
      screen: 'narrative-radar',
      overrideLeadSymbol: null,
      noticeLine: null,
    }
  }

  if (intent.proposal) {
    return openConfirmGate(state, intent.proposal, returnScreen)
  }

  return {
    ...state,
    screen: returnScreen,
    noticeLine: intent.message,
  }
}

function fmtCompact(p: number): string {
  return p >= 100 ? `$${p.toFixed(2)}` : p >= 1 ? `$${p.toFixed(3)}` : `$${p.toFixed(4)}`
}

export function buildOpenOrderProposal(
  token: TokenQuote,
  side: 'long' | 'short',
  notionalUsd: number,
): TradeProposal {
  const slPrice =
    side === 'long'
      ? token.price * (1 - DEFAULT_STOP_LOSS_PCT / 100)
      : token.price * (1 + DEFAULT_STOP_LOSS_PCT / 100)
  return {
    action: 'open_order',
    symbol: token.symbol,
    side,
    notionalUsd,
    stopLossPct: DEFAULT_STOP_LOSS_PCT,
    estimatedPrice: token.price,
    summaryLine: `${side.toUpperCase()} ${token.symbol} $${notionalUsd} · ISOLATED MKT`,
    detailLine: `EST ${fmtCompact(token.price)} | AUTO SL ${DEFAULT_STOP_LOSS_PCT}% (${fmtCompact(slPrice)})`,
  }
}

export function buildMoveAlertProposal(token: TokenQuote, movePct = DEFAULT_ALERT_MOVE_PCT): TradeProposal {
  return {
    action: 'set_alert',
    symbol: token.symbol,
    alertCondition: 'move_pct',
    alertMovePct: movePct,
    estimatedPrice: token.price,
    summaryLine: `SET ALERT ${token.symbol} +/-${movePct}%`,
    detailLine: `LIVE ${fmtCompact(token.price)} | G2 INTERRUPT`,
  }
}

export function buildPositionActionProposal(
  position: DemoPosition,
  actionIndex: number,
): TradeProposal {
  if (actionIndex === 0) {
    return {
      action: 'close_position',
      symbol: position.symbol,
      closePct: 50,
      estimatedPrice: position.markPrice,
      summaryLine: `CLOSE 50% ${position.symbol} (${position.side.toUpperCase()})`,
      detailLine: `REDUCE-ONLY MKT | EST $${position.markPrice.toFixed(2)}`,
    }
  }
  if (actionIndex === 1) {
    return {
      action: 'close_position',
      symbol: position.symbol,
      closePct: 100,
      estimatedPrice: position.markPrice,
      summaryLine: `CLOSE ALL ${position.symbol} (${position.side.toUpperCase()})`,
      detailLine: `FULL MARKET CLOSE | EST $${position.markPrice.toFixed(2)}`,
    }
  }
  return {
    action: 'add_margin',
    symbol: position.symbol,
    amountUsd: DEFAULT_ADD_MARGIN_USD,
    estimatedPrice: position.markPrice,
    summaryLine: `ADD +$${DEFAULT_ADD_MARGIN_USD} MARGIN · ${position.symbol}`,
    detailLine: `ISOLATED USDT MARGIN | ${position.leverage}x`,
  }
}

function proposalToExecuteRequest(proposal: TradeProposal): TradeExecuteRequest | null {
  if (proposal.action === 'open_order') {
    return {
      confirmed: true,
      action: 'open_order',
      symbol: proposal.symbol,
      side: proposal.side,
      notionalUsd: proposal.notionalUsd,
      stopLossPct: proposal.stopLossPct,
    }
  }
  if (proposal.action === 'close_position') {
    return {
      confirmed: true,
      action: 'close_position',
      symbol: proposal.symbol,
      closePct: proposal.closePct,
    }
  }
  if (proposal.action === 'add_margin') {
    return {
      confirmed: true,
      action: 'add_margin',
      symbol: proposal.symbol,
      amountUsd: proposal.amountUsd,
    }
  }
  return null
}

function proposalToAlertRequest(proposal: TradeProposal): CreateAlertRequest | null {
  if (proposal.action !== 'set_alert') return null
  const condition = proposal.alertCondition ?? 'move_pct'
  if (condition === 'move_pct') {
    return {
      symbol: proposal.symbol,
      condition,
      movePct: proposal.alertMovePct ?? DEFAULT_ALERT_MOVE_PCT,
    }
  }
  return {
    symbol: proposal.symbol,
    condition,
    targetPrice: proposal.alertTargetPrice,
  }
}

export function reduceHudEvent(state: G2HudState, gesture: HudGesture): HudTransition {
  if (gesture === 'ignore') {
    return { state, effect: 'none' }
  }

  if (gesture === 'teardown') {
    return {
      state: { ...state, lastGesture: 'exit' },
      effect: 'teardown',
    }
  }

  // VOICE HOLD-TO-SPEAK (works from Radar, Quick Actions, or Trading Session)
  if (
    gesture === 'long-press' &&
    state.screen !== 'voice-capture' &&
    !(state.screen === 'confirm-gate' && state.confirmStatus === 'executing')
  ) {
    const returnScreen: 'narrative-radar' | 'trading-session' =
      state.screen === 'trading-session' ? 'trading-session' : 'narrative-radar'
    return {
      state: {
        ...state,
        screen: 'voice-capture',
        voicePhase: 'listening',
        voiceReturnScreen: returnScreen,
        noticeLine: null,
        lastGesture: 'hold-voice',
      },
      effect: 'start-mic',
    }
  }

  if (state.screen === 'voice-capture') {
    if (gesture === 'long-press-release' || gesture === 'tap') {
      if (state.voicePhase === 'listening') {
        return {
          state: {
            ...state,
            voicePhase: 'thinking',
            lastGesture: 'release-voice',
          },
          effect: 'stop-mic-submit',
        }
      }
      return { state, effect: 'none' }
    }
    if (gesture === 'double-tap') {
      return {
        state: {
          ...state,
          screen: state.voiceReturnScreen,
          voicePhase: 'listening',
          lastGesture: '2x-back',
        },
        effect: 'stop-mic-cancel',
      }
    }
    return { state, effect: 'none' }
  }

  // ALERT INTERRUPT BANNER (1x Tap -> Ack & Jump to Quick Actions; 2x Tap -> Ack & Dismiss)
  if (state.screen === 'alert-interrupt' && state.activeAlert) {
    const alertId = state.activeAlert.id
    const alertSymbol = state.activeAlert.symbol
    const dismissedAlertIds = state.dismissedAlertIds.includes(alertId)
      ? state.dismissedAlertIds
      : [...state.dismissedAlertIds, alertId]

    if (gesture === 'tap') {
      return {
        state: {
          ...state,
          screen: 'quick-actions',
          quickActionIndex: 0,
          overrideLeadSymbol: alertSymbol,
          activeAlert: null,
          dismissedAlertIds,
          noticeLine: null,
          lastGesture: 'tap',
        },
        effect: 'ack-alert',
        ackAlertId: alertId,
      }
    }

    if (gesture === 'double-tap') {
      return {
        state: {
          ...state,
          screen: state.alertReturnScreen,
          activeAlert: null,
          dismissedAlertIds,
          lastGesture: '2x-back',
        },
        effect: 'ack-alert',
        ackAlertId: alertId,
      }
    }

    return { state, effect: 'none' }
  }

  // 1. ROOT SCREEN: Narrative Radar
  if (state.screen === 'narrative-radar') {
    if (gesture === 'double-tap') {
      return {
        state: { ...state, lastGesture: '2x-exit' },
        effect: 'shutdown',
      }
    }

    const pinnedCount = Math.max(1, state.preferences.pinnedNarrativeIds.length)
    if (gesture === 'swipe-down') {
      return {
        state: {
          ...state,
          activePinnedIndex: (state.activePinnedIndex + 1) % pinnedCount,
          activeTokenIndex: 0,
          overrideLeadSymbol: null,
          noticeLine: null,
          lastGesture: 'swipe-down',
        },
        effect: 'render',
      }
    }
    if (gesture === 'swipe-up') {
      return {
        state: {
          ...state,
          activePinnedIndex: (state.activePinnedIndex - 1 + pinnedCount) % pinnedCount,
          activeTokenIndex: 0,
          overrideLeadSymbol: null,
          noticeLine: null,
          lastGesture: 'swipe-up',
        },
        effect: 'render',
      }
    }
    if (gesture === 'tap') {
      return {
        state: {
          ...state,
          screen: 'quick-actions',
          quickActionIndex: 0,
          overrideLeadSymbol: null,
          noticeLine: null,
          lastGesture: 'tap',
        },
        effect: 'render',
      }
    }
    return { state, effect: 'none' }
  }

  // 2. QUICK ACTIONS SCREEN
  if (state.screen === 'quick-actions') {
    if (gesture === 'double-tap') {
      return {
        state: {
          ...state,
          screen: 'narrative-radar',
          overrideLeadSymbol: null,
          noticeLine: null,
          lastGesture: '2x-back',
        },
        effect: 'render',
      }
    }
    if (gesture === 'swipe-down') {
      return {
        state: {
          ...state,
          quickActionIndex: (state.quickActionIndex + 1) % QUICK_ACTION_COUNT,
          noticeLine: null,
          lastGesture: 'swipe-down',
        },
        effect: 'render',
      }
    }
    if (gesture === 'swipe-up') {
      return {
        state: {
          ...state,
          quickActionIndex: (state.quickActionIndex - 1 + QUICK_ACTION_COUNT) % QUICK_ACTION_COUNT,
          noticeLine: null,
          lastGesture: 'swipe-up',
        },
        effect: 'render',
      }
    }
    if (gesture === 'tap') {
      const leadToken = selectLeadToken(state)
      if (state.quickActionIndex === 0 && leadToken) {
        return {
          state: openConfirmGate(
            { ...state, lastGesture: 'tap' },
            buildOpenOrderProposal(leadToken, 'long', state.preferences.defaultNotionalUsd),
            'narrative-radar',
          ),
          effect: 'render',
        }
      }
      if (state.quickActionIndex === 1 && leadToken) {
        return {
          state: openConfirmGate(
            { ...state, lastGesture: 'tap' },
            buildOpenOrderProposal(leadToken, 'short', state.preferences.defaultNotionalUsd),
            'narrative-radar',
          ),
          effect: 'render',
        }
      }
      if (state.quickActionIndex === 2 && leadToken) {
        return {
          state: openConfirmGate(
            { ...state, lastGesture: 'tap' },
            buildMoveAlertProposal(leadToken, DEFAULT_ALERT_MOVE_PCT),
            'narrative-radar',
          ),
          effect: 'render',
        }
      }
      if (state.quickActionIndex === 3) {
        return {
          state: {
            ...state,
            screen: 'trading-session',
            overrideLeadSymbol: null,
            sessionPositionIndex: 0,
            sessionActionOpen: false,
            sessionActionIndex: 0,
            noticeLine: null,
            lastGesture: 'tap',
          },
          effect: 'render',
        }
      }
    }
    return { state, effect: 'none' }
  }

  // 3. CONFIRM GATE SCREEN (Mandatory approval before ANY trade or alert executes)
  if (state.screen === 'confirm-gate') {
    if (state.confirmStatus === 'executing') {
      return { state, effect: 'none' }
    }

    if (state.confirmStatus === 'done' || state.confirmStatus === 'error') {
      if (gesture === 'tap' || gesture === 'double-tap') {
        const wasAlert = state.pendingProposal?.action === 'set_alert'
        const nextScreen: HudScreen =
          state.confirmStatus === 'done' && !wasAlert
            ? 'trading-session'
            : state.confirmReturnScreen
        return {
          state: {
            ...state,
            screen: nextScreen,
            pendingProposal: null,
            confirmStatus: 'pending',
            confirmReceipt: null,
            overrideLeadSymbol: null,
            lastGesture: gesture === 'double-tap' ? '2x-back' : 'tap',
          },
          effect: 'render',
        }
      }
      return { state, effect: 'none' }
    }

    if (gesture === 'double-tap') {
      return {
        state: {
          ...state,
          screen: state.confirmReturnScreen,
          pendingProposal: null,
          confirmStatus: 'pending',
          confirmReceipt: null,
          lastGesture: '2x-back',
        },
        effect: 'render',
      }
    }

    if (gesture === 'tap' && state.pendingProposal) {
      const alertRequest = proposalToAlertRequest(state.pendingProposal)
      if (alertRequest) {
        return {
          state: {
            ...state,
            confirmStatus: 'executing',
            confirmReceipt: null,
            lastGesture: 'tap',
          },
          effect: 'create-alert',
          alertRequest,
        }
      }

      const executeRequest = proposalToExecuteRequest(state.pendingProposal)
      if (executeRequest) {
        return {
          state: {
            ...state,
            confirmStatus: 'executing',
            confirmReceipt: null,
            lastGesture: 'tap',
          },
          effect: 'execute-trade',
          executeRequest,
        }
      }
    }

    return { state, effect: 'none' }
  }

  // 4. TRADING SESSION SCREEN
  if (state.screen === 'trading-session') {
    const positions = state.session?.positions ?? []

    if (gesture === 'double-tap') {
      if (state.sessionActionOpen) {
        return {
          state: {
            ...state,
            sessionActionOpen: false,
            sessionActionIndex: 0,
            lastGesture: '2x-back',
          },
          effect: 'render',
        }
      }
      return {
        state: {
          ...state,
          screen: 'narrative-radar',
          sessionActionOpen: false,
          lastGesture: '2x-back',
        },
        effect: 'render',
      }
    }

    if (state.sessionActionOpen) {
      if (gesture === 'swipe-down') {
        return {
          state: {
            ...state,
            sessionActionIndex: (state.sessionActionIndex + 1) % POSITION_ACTION_COUNT,
            lastGesture: 'swipe-down',
          },
          effect: 'render',
        }
      }
      if (gesture === 'swipe-up') {
        return {
          state: {
            ...state,
            sessionActionIndex:
              (state.sessionActionIndex - 1 + POSITION_ACTION_COUNT) % POSITION_ACTION_COUNT,
            lastGesture: 'swipe-up',
          },
          effect: 'render',
        }
      }
      if (gesture === 'tap') {
        const position = selectActivePosition(state)
        if (!position) return { state, effect: 'none' }
        return {
          state: openConfirmGate(
            { ...state, lastGesture: 'tap' },
            buildPositionActionProposal(position, state.sessionActionIndex),
            'trading-session',
          ),
          effect: 'render',
        }
      }
      return { state, effect: 'none' }
    }

    if (positions.length > 0) {
      if (gesture === 'swipe-down') {
        return {
          state: {
            ...state,
            sessionPositionIndex: (state.sessionPositionIndex + 1) % positions.length,
            lastGesture: 'swipe-down',
          },
          effect: 'render',
        }
      }
      if (gesture === 'swipe-up') {
        return {
          state: {
            ...state,
            sessionPositionIndex:
              (state.sessionPositionIndex - 1 + positions.length) % positions.length,
            lastGesture: 'swipe-up',
          },
          effect: 'render',
        }
      }
      if (gesture === 'tap') {
        return {
          state: {
            ...state,
            sessionActionOpen: true,
            sessionActionIndex: 0,
            lastGesture: 'tap',
          },
          effect: 'render',
        }
      }
    }

    return { state, effect: 'none' }
  }

  return { state, effect: 'none' }
}
