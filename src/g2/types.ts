import type {
  CreateAlertRequest,
  PriceAlert,
  RadarResponse,
  SessionResponse,
  TradeExecuteRequest,
  TradeProposal,
  TraderPreferences,
} from '../shared/types.ts'

export type HudScreen =
  | 'narrative-radar'
  | 'token-select'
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

export type ConfirmReturnScreen =
  | 'narrative-radar'
  | 'token-select'
  | 'quick-actions'
  | 'trading-session'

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
  confirmReturnScreen: ConfirmReturnScreen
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
