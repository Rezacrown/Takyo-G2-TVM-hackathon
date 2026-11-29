import type { HudGesture } from './events.ts'
import { buildMoveAlertProposal, buildOpenOrderProposal } from './proposals.ts'
import { reduceConfirmGate, reduceTradingSession } from './reducers-trading.ts'
import { openConfirmGate, selectLeadToken } from './selectors.ts'
import {
  DEFAULT_ALERT_MOVE_PCT,
  QUICK_ACTION_COUNT,
  type G2HudState,
  type HudTransition,
} from './types.ts'

function reduceVoiceCapture(state: G2HudState, gesture: HudGesture): HudTransition {
  if (gesture === 'long-press-release' || gesture === 'tap') {
    if (state.voicePhase === 'listening') {
      return {
        state: { ...state, voicePhase: 'thinking', lastGesture: 'release-voice' },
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

function reduceAlertInterrupt(state: G2HudState, gesture: HudGesture): HudTransition {
  const alert = state.activeAlert
  if (!alert) return { state, effect: 'none' }

  const dismissedAlertIds = state.dismissedAlertIds.includes(alert.id)
    ? state.dismissedAlertIds
    : [...state.dismissedAlertIds, alert.id]

  if (gesture === 'tap') {
    return {
      state: {
        ...state,
        screen: 'quick-actions',
        quickActionIndex: 0,
        overrideLeadSymbol: alert.symbol,
        activeAlert: null,
        dismissedAlertIds,
        noticeLine: null,
        lastGesture: 'tap',
      },
      effect: 'ack-alert',
      ackAlertId: alert.id,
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
      ackAlertId: alert.id,
    }
  }
  return { state, effect: 'none' }
}

function reduceNarrativeRadar(state: G2HudState, gesture: HudGesture): HudTransition {
  if (gesture === 'double-tap') {
    return { state: { ...state, lastGesture: '2x-exit' }, effect: 'shutdown' }
  }
  const pinnedCount = Math.max(1, state.preferences.pinnedNarrativeIds.length)
  if (gesture === 'swipe-down' || gesture === 'swipe-up') {
    const delta = gesture === 'swipe-down' ? 1 : -1
    return {
      state: {
        ...state,
        activePinnedIndex: (state.activePinnedIndex + delta + pinnedCount) % pinnedCount,
        activeTokenIndex: 0,
        overrideLeadSymbol: null,
        noticeLine: null,
        lastGesture: gesture,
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

function reduceQuickActions(state: G2HudState, gesture: HudGesture): HudTransition {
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
  if (gesture === 'swipe-down' || gesture === 'swipe-up') {
    const delta = gesture === 'swipe-down' ? 1 : -1
    return {
      state: {
        ...state,
        quickActionIndex: (state.quickActionIndex + delta + QUICK_ACTION_COUNT) % QUICK_ACTION_COUNT,
        noticeLine: null,
        lastGesture: gesture,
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

export function reduceHudEvent(state: G2HudState, gesture: HudGesture): HudTransition {
  if (gesture === 'ignore') return { state, effect: 'none' }
  if (gesture === 'teardown') {
    return { state: { ...state, lastGesture: 'exit' }, effect: 'teardown' }
  }
  if (
    gesture === 'long-press' &&
    state.screen !== 'voice-capture' &&
    !(state.screen === 'confirm-gate' && state.confirmStatus === 'executing')
  ) {
    const returnScreen = state.screen === 'trading-session' ? 'trading-session' : 'narrative-radar'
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

  switch (state.screen) {
    case 'voice-capture':
      return reduceVoiceCapture(state, gesture)
    case 'alert-interrupt':
      return reduceAlertInterrupt(state, gesture)
    case 'narrative-radar':
      return reduceNarrativeRadar(state, gesture)
    case 'quick-actions':
      return reduceQuickActions(state, gesture)
    case 'confirm-gate':
      return reduceConfirmGate(state, gesture)
    case 'trading-session':
      return reduceTradingSession(state, gesture)
  }
}
