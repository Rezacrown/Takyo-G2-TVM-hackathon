import type { HudGesture } from './events.ts'
import {
  buildPositionActionProposal,
  proposalToAlertRequest,
  proposalToExecuteRequest,
} from './proposals.ts'
import { openConfirmGate, selectActivePosition } from './selectors.ts'
import {
  POSITION_ACTION_COUNT,
  type G2HudState,
  type HudScreen,
  type HudTransition,
} from './types.ts'

export function reduceConfirmGate(state: G2HudState, gesture: HudGesture): HudTransition {
  if (state.confirmStatus === 'executing') return { state, effect: 'none' }

  if (state.confirmStatus === 'done' || state.confirmStatus === 'error') {
    if (gesture !== 'tap' && gesture !== 'double-tap') return { state, effect: 'none' }
    const wasAlert = state.pendingProposal?.action === 'set_alert'
    const nextScreen: HudScreen =
      state.confirmStatus === 'done' && !wasAlert ? 'trading-session' : state.confirmReturnScreen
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
        state: { ...state, confirmStatus: 'executing', confirmReceipt: null, lastGesture: 'tap' },
        effect: 'create-alert',
        alertRequest,
      }
    }
    const executeRequest = proposalToExecuteRequest(state.pendingProposal)
    if (executeRequest) {
      return {
        state: { ...state, confirmStatus: 'executing', confirmReceipt: null, lastGesture: 'tap' },
        effect: 'execute-trade',
        executeRequest,
      }
    }
  }
  return { state, effect: 'none' }
}

export function reduceTradingSession(state: G2HudState, gesture: HudGesture): HudTransition {
  const positions = state.session?.positions ?? []
  if (gesture === 'double-tap') {
    return state.sessionActionOpen
      ? {
          state: { ...state, sessionActionOpen: false, sessionActionIndex: 0, lastGesture: '2x-back' },
          effect: 'render',
        }
      : {
          state: { ...state, screen: 'narrative-radar', sessionActionOpen: false, lastGesture: '2x-back' },
          effect: 'render',
        }
  }

  if (state.sessionActionOpen) {
    if (gesture === 'swipe-down' || gesture === 'swipe-up') {
      const delta = gesture === 'swipe-down' ? 1 : -1
      return {
        state: {
          ...state,
          sessionActionIndex:
            (state.sessionActionIndex + delta + POSITION_ACTION_COUNT) % POSITION_ACTION_COUNT,
          lastGesture: gesture,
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
    if (gesture === 'swipe-down' || gesture === 'swipe-up') {
      const delta = gesture === 'swipe-down' ? 1 : -1
      return {
        state: {
          ...state,
          sessionPositionIndex: (state.sessionPositionIndex + delta + positions.length) % positions.length,
          lastGesture: gesture,
        },
        effect: 'render',
      }
    }
    if (gesture === 'tap') {
      return {
        state: { ...state, sessionActionOpen: true, sessionActionIndex: 0, lastGesture: 'tap' },
        effect: 'render',
      }
    }
  }
  return { state, effect: 'none' }
}
