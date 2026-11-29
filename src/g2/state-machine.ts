import type {
  DemoPosition,
  NarrativeId,
  NarrativeSnapshot,
  RadarResponse,
  SessionResponse,
  TokenQuote,
  TradeExecuteRequest,
  TradeExecuteResponse,
  TradeProposal,
  TraderPreferences,
} from '../shared/types.ts'
import type { HudGesture } from './events.ts'

export type HudScreen = 'narrative-radar' | 'quick-actions' | 'confirm-gate' | 'trading-session'

export type HudEffect = 'none' | 'render' | 'shutdown' | 'teardown' | 'execute-trade'

export type ConfirmStatus = 'pending' | 'executing' | 'done' | 'error'

export type HudLastGesture =
  | 'ready'
  | 'swipe-up'
  | 'swipe-down'
  | 'tap'
  | '2x-exit'
  | '2x-back'
  | 'hold-voice'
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
  quickActionIndex: number
  sessionPositionIndex: number
  sessionActionOpen: boolean
  sessionActionIndex: number
  pendingProposal: TradeProposal | null
  confirmReturnScreen: 'narrative-radar' | 'trading-session'
  confirmStatus: ConfirmStatus
  confirmReceipt: string | null
  noticeLine: string | null
  lastGesture: HudLastGesture
}

export interface HudTransition {
  state: G2HudState
  effect: HudEffect
  executeRequest?: TradeExecuteRequest
}

export const QUICK_ACTION_COUNT = 4
export const POSITION_ACTION_COUNT = 3
export const DEFAULT_STOP_LOSS_PCT = 3
export const DEFAULT_ADD_MARGIN_USD = 500

export function createInitialHudState(preferences: TraderPreferences): G2HudState {
  return {
    screen: 'narrative-radar',
    preferences,
    radar: null,
    radarError: null,
    session: null,
    activePinnedIndex: 0,
    activeTokenIndex: 0,
    quickActionIndex: 0,
    sessionPositionIndex: 0,
    sessionActionOpen: false,
    sessionActionIndex: 0,
    pendingProposal: null,
    confirmReturnScreen: 'narrative-radar',
    confirmStatus: 'pending',
    confirmReceipt: null,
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
  return {
    ...state,
    radar,
    radarError,
    activePinnedIndex: Math.max(0, clampedPinnedIndex),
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

export function buildOpenOrderProposal(
  token: TokenQuote,
  side: 'long' | 'short',
  notionalUsd: number,
): TradeProposal {
  const slPrice =
    side === 'long'
      ? token.price * (1 - DEFAULT_STOP_LOSS_PCT / 100)
      : token.price * (1 + DEFAULT_STOP_LOSS_PCT / 100)
  const fmtPrice = (p: number) =>
    p >= 100 ? `$${p.toFixed(2)}` : p >= 1 ? `$${p.toFixed(3)}` : `$${p.toFixed(4)}`
  return {
    action: 'open_order',
    symbol: token.symbol,
    side,
    notionalUsd,
    stopLossPct: DEFAULT_STOP_LOSS_PCT,
    estimatedPrice: token.price,
    summaryLine: `${side.toUpperCase()} ${token.symbol} $${notionalUsd} · ISOLATED MKT`,
    detailLine: `EST ${fmtPrice(token.price)} | AUTO SL ${DEFAULT_STOP_LOSS_PCT}% (${fmtPrice(slPrice)})`,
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

function proposalToExecuteRequest(proposal: TradeProposal): TradeExecuteRequest {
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
  return {
    confirmed: true,
    action: 'add_margin',
    symbol: proposal.symbol,
    amountUsd: proposal.amountUsd,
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

  if (gesture === 'long-press') {
    return {
      state: { ...state, lastGesture: 'hold-voice' },
      effect: 'render',
    }
  }

  // 1. ROOT SCREEN: Narrative Radar
  if (state.screen === 'narrative-radar') {
    if (gesture === 'double-tap') {
      // Mandatory Even Hub QA rule: double-tap on root screen calls shutDownPageContainer(1).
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
      if (state.quickActionIndex === 2) {
        return {
          state: {
            ...state,
            noticeLine: leadToken
              ? `ALERT ±3% ${leadToken.symbol} · Arming connects in Price Alerts`
              : 'Waiting for live OKX token price...',
            lastGesture: 'tap',
          },
          effect: 'render',
        }
      }
      if (state.quickActionIndex === 3) {
        return {
          state: {
            ...state,
            screen: 'trading-session',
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

  // 3. CONFIRM GATE SCREEN (Mandatory approval before ANY write executes)
  if (state.screen === 'confirm-gate') {
    if (state.confirmStatus === 'executing') {
      return { state, effect: 'none' }
    }

    if (state.confirmStatus === 'done' || state.confirmStatus === 'error') {
      if (gesture === 'tap' || gesture === 'double-tap') {
        const nextScreen: HudScreen =
          state.confirmStatus === 'done' ? 'trading-session' : state.confirmReturnScreen
        return {
          state: {
            ...state,
            screen: nextScreen,
            pendingProposal: null,
            confirmStatus: 'pending',
            confirmReceipt: null,
            lastGesture: gesture === 'double-tap' ? '2x-back' : 'tap',
          },
          effect: 'render',
        }
      }
      return { state, effect: 'none' }
    }

    // confirmStatus === 'pending'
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
      return {
        state: {
          ...state,
          confirmStatus: 'executing',
          confirmReceipt: null,
          lastGesture: 'tap',
        },
        effect: 'execute-trade',
        executeRequest: proposalToExecuteRequest(state.pendingProposal),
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
