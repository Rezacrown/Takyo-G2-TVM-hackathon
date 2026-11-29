import type {
  NarrativeId,
  NarrativeSnapshot,
  RadarResponse,
  TokenQuote,
  TraderPreferences,
} from '../shared/types.ts'
import type { HudGesture } from './events.ts'

export type HudScreen = 'narrative-radar'

export type HudEffect = 'none' | 'render' | 'shutdown' | 'teardown'

export type HudLastGesture =
  | 'ready'
  | 'swipe-up'
  | 'swipe-down'
  | 'tap'
  | '2x-exit'
  | 'hold-voice'
  | 'focus'
  | 'exit'

export interface G2HudState {
  screen: HudScreen
  preferences: TraderPreferences
  radar: RadarResponse | null
  radarError: string | null
  activePinnedIndex: number
  activeTokenIndex: number
  lastGesture: HudLastGesture
}

export interface HudTransition {
  state: G2HudState
  effect: HudEffect
}

export function createInitialHudState(preferences: TraderPreferences): G2HudState {
  return {
    screen: 'narrative-radar',
    preferences,
    radar: null,
    radarError: null,
    activePinnedIndex: 0,
    activeTokenIndex: 0,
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
    activePinnedIndex: index,
    activeTokenIndex: 0,
    lastGesture: 'focus',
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

  if (gesture === 'double-tap') {
    // Root Narrative Radar screen: double-tap triggers mandatory Even Hub exit dialog.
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
        lastGesture: 'swipe-up',
      },
      effect: 'render',
    }
  }

  if (gesture === 'tap') {
    const active = selectActiveNarrative(state)
    const visibleCount = active ? Math.max(1, selectVisibleTokens(state, active).length) : 1
    return {
      state: {
        ...state,
        activeTokenIndex: (state.activeTokenIndex + 1) % visibleCount,
        lastGesture: 'tap',
      },
      effect: 'render',
    }
  }

  if (gesture === 'long-press') {
    return {
      state: {
        ...state,
        lastGesture: 'hold-voice',
      },
      effect: 'render',
    }
  }

  return { state, effect: 'none' }
}
