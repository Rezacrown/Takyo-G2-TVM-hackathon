import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react'
import type { G2BridgeController } from '../g2/bridge-controller.ts'
import { updateHudPreferences, type G2HudState } from '../g2/state-machine.ts'
import { PREFERENCES_STORAGE_KEY, saveBrowserPreferences } from '../lib/preferences.ts'
import {
  sanitizeNotionalUsd,
  toggleNarrativeToken,
  togglePinnedNarrative,
} from '../shared/catalog.ts'
import type { LanguageCode, NarrativeId, TraderPreferences } from '../shared/types.ts'

export function useTakyoPreferences(params: {
  bridge: G2BridgeController
  hudStateRef: MutableRefObject<G2HudState>
  setHudState: Dispatch<SetStateAction<G2HudState>>
  maxOrderUsd?: number
  showToast: (message: string) => void
}) {
  const { bridge, hudStateRef, setHudState, maxOrderUsd, showToast } = params

  const persistPreferences = useCallback(
    (next: TraderPreferences) => {
      saveBrowserPreferences(next)
      bridge.writeStorage(PREFERENCES_STORAGE_KEY, JSON.stringify(next))
    },
    [bridge],
  )

  const handleTogglePin = useCallback(
    (narrativeId: NarrativeId) => {
      const res = togglePinnedNarrative(hudStateRef.current.preferences, narrativeId)
      if (!res.changed) {
        if (res.reason === 'max-limit') showToast('Maximum 5 Pinned Narratives reached')
        if (res.reason === 'min-limit') showToast('Keep at least 1 Pinned Narrative on G2')
        return
      }
      const nextState = updateHudPreferences(hudStateRef.current, res.next)
      hudStateRef.current = nextState
      setHudState(nextState)
      persistPreferences(res.next)
    },
    [hudStateRef, persistPreferences, setHudState, showToast],
  )

  const handleToggleToken = useCallback(
    (narrativeId: NarrativeId, symbol: string) => {
      const res = toggleNarrativeToken(hudStateRef.current.preferences, narrativeId, symbol)
      if (!res.changed) {
        if (res.reason === 'min-token') showToast('Keep at least 1 token visible per Narrative')
        return
      }
      const nextState = updateHudPreferences(hudStateRef.current, res.next)
      hudStateRef.current = nextState
      setHudState(nextState)
      persistPreferences(res.next)
    },
    [hudStateRef, persistPreferences, setHudState, showToast],
  )

  const handleChangeLanguage = useCallback(
    (language: LanguageCode) => {
      const nextPrefs: TraderPreferences = { ...hudStateRef.current.preferences, language }
      const nextState = updateHudPreferences(hudStateRef.current, nextPrefs)
      hudStateRef.current = nextState
      setHudState(nextState)
      persistPreferences(nextPrefs)
    },
    [hudStateRef, persistPreferences, setHudState],
  )

  const handleChangeNotional = useCallback(
    (amountUsd: number) => {
      const sanitized = sanitizeNotionalUsd(amountUsd, maxOrderUsd)
      const nextPrefs: TraderPreferences = {
        ...hudStateRef.current.preferences,
        defaultNotionalUsd: sanitized,
      }
      const nextState = updateHudPreferences(hudStateRef.current, nextPrefs)
      hudStateRef.current = nextState
      setHudState(nextState)
      persistPreferences(nextPrefs)
      showToast(`Default quick-order set to $${sanitized} USD`)
    },
    [hudStateRef, maxOrderUsd, persistPreferences, setHudState, showToast],
  )

  return {
    handleTogglePin,
    handleToggleToken,
    handleChangeLanguage,
    handleChangeNotional,
  }
}
