import { Radio, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BottomNav, NAV_TABS, type CompanionTabId } from './components/BottomNav.tsx'
import { G2LensMirror } from './components/G2LensMirror.tsx'
import { HistoryTab } from './components/HistoryTab.tsx'
import { RadarTab } from './components/RadarTab.tsx'
import { SessionTab } from './components/SessionTab.tsx'
import { SettingsTab } from './components/SettingsTab.tsx'
import { Badge } from './components/ui/badge.tsx'
import { getG2BridgeController, type G2ConnectionStatus } from './g2/bridge-controller.ts'
import type { HudGesture } from './g2/events.ts'
import { renderRadarHud } from './g2/renderer.ts'
import {
  createInitialHudState,
  focusPinnedNarrative,
  reduceHudEvent,
  selectActiveNarrative,
  updateHudPreferences,
  updateHudRadar,
  type G2HudState,
} from './g2/state-machine.ts'
import { fetchHealth, fetchRadar } from './lib/api.ts'
import { formatSignedPercent } from './lib/format.ts'
import {
  loadBrowserPreferences,
  parseStoredPreferences,
  PREFERENCES_STORAGE_KEY,
  saveBrowserPreferences,
} from './lib/preferences.ts'
import { cn } from './lib/utils.ts'
import { toggleNarrativeToken, togglePinnedNarrative } from './shared/catalog.ts'
import type {
  HealthResponse,
  LanguageCode,
  NarrativeId,
  NotionalUsd,
  TraderPreferences,
} from './shared/types.ts'

const POLL_INTERVAL_MS = 30_000

export function App() {
  const [activeTab, setActiveTab] = useState<CompanionTabId>('radar')
  const [hudState, setHudState] = useState<G2HudState>(() =>
    createInitialHudState(loadBrowserPreferences()),
  )
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [loadingRadar, setLoadingRadar] = useState(true)
  const [connectionStatus, setConnectionStatus] = useState<G2ConnectionStatus>('connecting')
  const [connectionDetail, setConnectionDetail] = useState('Initializing Even G2 bridge...')
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const bridge = useMemo(() => getG2BridgeController(), [])
  const hudText = useMemo(() => renderRadarHud(hudState), [hudState])
  const hudStateRef = useRef(hudState)
  hudStateRef.current = hudState
  const latestHudTextRef = useRef(hudText)
  latestHudTextRef.current = hudText
  const requestSeqRef = useRef(0)

  const showToast = useCallback((message: string) => {
    setToastMessage(message)
  }, [])

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => setToastMessage(null), 2_600)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  const persistPreferences = useCallback(
    (next: TraderPreferences) => {
      saveBrowserPreferences(next)
      bridge.writeStorage(PREFERENCES_STORAGE_KEY, JSON.stringify(next))
    },
    [bridge],
  )

  const applyGesture = useCallback(
    (gesture: HudGesture) => {
      const transition = reduceHudEvent(hudStateRef.current, gesture)
      hudStateRef.current = transition.state
      setHudState(transition.state)
      if (transition.effect === 'shutdown') {
        bridge.requestShutdown()
        showToast('2x Tap: Requested Even G2 system exit dialog')
      }
    },
    [bridge, showToast],
  )

  // Attach to singleton Even G2 Bridge (connects once even under React StrictMode).
  useEffect(() => {
    let active = true
    const detach = bridge.attach(latestHudTextRef.current, {
      onGesture: gesture => {
        if (active) applyGesture(gesture)
      },
      onStatusChange: (status, detail) => {
        if (active) {
          setConnectionStatus(status)
          setConnectionDetail(detail)
          if (status === 'connected') {
            bridge.render(latestHudTextRef.current)
          }
        }
      },
    })

    void bridge.readStorage(PREFERENCES_STORAGE_KEY).then(storedRaw => {
      const hydrated = parseStoredPreferences(storedRaw)
      if (hydrated && active) {
        saveBrowserPreferences(hydrated)
        setHudState(prev => updateHudPreferences(prev, hydrated))
      }
    })

    return () => {
      active = false
      detach()
    }
  }, [applyGesture, bridge])

  // Push every rendered HUD string to the G2 bridge (controller serializes & deduplicates).
  useEffect(() => {
    bridge.render(hudText)
  }, [bridge, hudText])

  const refreshLiveData = useCallback(async (lang: LanguageCode) => {
    const seq = ++requestSeqRef.current
    setLoadingRadar(true)
    try {
      const [radarData, healthData] = await Promise.all([
        fetchRadar(lang),
        fetchHealth().catch(() => null),
      ])
      if (seq !== requestSeqRef.current) return
      setHudState(prev => updateHudRadar(prev, radarData, null))
      if (healthData) setHealth(healthData)
    } catch (err) {
      if (seq !== requestSeqRef.current) return
      const message = err instanceof Error ? err.message : 'Unable to fetch live OKX radar'
      setHudState(prev => updateHudRadar(prev, prev.radar, message))
    } finally {
      if (seq === requestSeqRef.current) {
        setLoadingRadar(false)
      }
    }
  }, [])

  // Fetch on mount, language change, and 30s live poll interval without aborting in-flight fetches.
  useEffect(() => {
    void refreshLiveData(hudState.preferences.language)

    const interval = window.setInterval(() => {
      void refreshLiveData(hudState.preferences.language)
    }, POLL_INTERVAL_MS)

    return () => {
      window.clearInterval(interval)
    }
  }, [hudState.preferences.language, refreshLiveData])

  const handleTogglePin = useCallback(
    (narrativeId: NarrativeId) => {
      const current = hudStateRef.current
      const res = togglePinnedNarrative(current.preferences, narrativeId)
      if (!res.changed) {
        if (res.reason === 'max-limit') showToast('Maximum 5 Pinned Narratives reached')
        if (res.reason === 'min-limit') showToast('Keep at least 1 Pinned Narrative on G2')
        return
      }
      const nextState = updateHudPreferences(current, res.next)
      hudStateRef.current = nextState
      setHudState(nextState)
      persistPreferences(res.next)
    },
    [persistPreferences, showToast],
  )

  const handleToggleToken = useCallback(
    (narrativeId: NarrativeId, symbol: string) => {
      const current = hudStateRef.current
      const res = toggleNarrativeToken(current.preferences, narrativeId, symbol)
      if (!res.changed) {
        if (res.reason === 'min-token') showToast('Keep at least 1 token visible per Narrative')
        return
      }
      const nextState = updateHudPreferences(current, res.next)
      hudStateRef.current = nextState
      setHudState(nextState)
      persistPreferences(res.next)
    },
    [persistPreferences, showToast],
  )

  const handleChangeLanguage = useCallback(
    (language: LanguageCode) => {
      const current = hudStateRef.current
      const nextPrefs: TraderPreferences = { ...current.preferences, language }
      const nextState = updateHudPreferences(current, nextPrefs)
      hudStateRef.current = nextState
      setHudState(nextState)
      persistPreferences(nextPrefs)
    },
    [persistPreferences],
  )

  const handleChangeNotional = useCallback(
    (defaultNotionalUsd: NotionalUsd) => {
      const current = hudStateRef.current
      const nextPrefs: TraderPreferences = { ...current.preferences, defaultNotionalUsd }
      const nextState = updateHudPreferences(current, nextPrefs)
      hudStateRef.current = nextState
      setHudState(nextState)
      persistPreferences(nextPrefs)
    },
    [persistPreferences],
  )

  const handleFocusOnG2 = useCallback((narrativeId: NarrativeId) => {
    setHudState(prev => focusPinnedNarrative(prev, narrativeId))
  }, [])

  const activeNarrative = selectActiveNarrative(hudState)

  const headerSummary = (
    <header className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-neutral-500">Even G2 · Track 03</p>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Takyo</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={health?.okxPublicReachable ? 'bull' : 'secondary'}>
            <Radio className="h-3 w-3" />
            <span>{health?.okxPublicReachable ? 'OKX Live' : 'Syncing'}</span>
          </Badge>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-neutral-950 text-xs font-bold text-white shadow-xs">
            TK
          </span>
        </div>
      </div>

      {/* Primary KPI Strip modeled after webview-reference.png */}
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutral-500">Active G2 Narrative</span>
          <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700">
            <span>{hudState.preferences.language.toUpperCase()}</span>
            <span>·</span>
            <span className="tabular-nums">${hudState.preferences.defaultNotionalUsd}</span>
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-3">
          <div className="text-2xl font-bold tracking-tight text-neutral-950 tabular-nums">
            {activeNarrative ? `${activeNarrative.sentimentScore}/100` : '--/100'}
          </div>
          <div className="text-right">
            <div className="text-sm font-semibold text-neutral-900">
              {activeNarrative?.name ?? 'Loading Radar...'}
            </div>
            {activeNarrative && (
              <div
                className={cn(
                  'inline-flex items-center gap-1 text-xs font-semibold tabular-nums',
                  activeNarrative.avgChange24hPct >= 0 ? 'text-emerald-600' : 'text-red-600',
                )}
              >
                {activeNarrative.avgChange24hPct >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                <span>
                  {formatSignedPercent(activeNarrative.avgChange24hPct)} (24h)
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )

  return (
    <div className="min-h-screen bg-[#F7F7F8] text-neutral-950">
      <div className="mx-auto max-w-6xl px-4 pb-24 pt-5 md:px-6 md:pb-10 md:pt-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[370px_minmax(0,1fr)] lg:grid-cols-[410px_minmax(0,1fr)]">
          {/* Left Column (Sticky on Desktop): Header + Signature Jet-Black Live G2 Lens Mirror */}
          <aside className="space-y-4 md:sticky md:top-6 md:self-start">
            {headerSummary}

            <G2LensMirror
              hudText={hudText}
              connectionStatus={connectionStatus}
              connectionDetail={connectionDetail}
              lastGesture={hudState.lastGesture}
              pinnedCount={hudState.preferences.pinnedNarrativeIds.length}
              activeIndex={hudState.activePinnedIndex}
              showControls
              onSimulateGesture={applyGesture}
            />

            {/* Quick Hint Pill on Desktop */}
            <div className="hidden items-center gap-2 rounded-2xl border border-neutral-200/80 bg-white px-4 py-3 text-xs text-neutral-600 md:flex">
              <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                Pin up to 5 Narratives or toggle coins on the right to update the G2 Lens Mirror instantly.
              </span>
            </div>
          </aside>

          {/* Right Column: Desktop Segmented Tabs + Active Tab Content */}
          <main className="min-w-0 space-y-5">
            {/* Desktop Top Pill Navigation */}
            <div className="hidden items-center justify-between gap-4 md:flex">
              <nav
                aria-label="Desktop workspace navigation"
                className="inline-flex items-center gap-1 rounded-full border border-neutral-200/90 bg-white p-1 shadow-2xs"
              >
                {NAV_TABS.map(tab => {
                  const Icon = tab.icon
                  const active = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer',
                        active
                          ? 'bg-neutral-950 text-white shadow-xs'
                          : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  )
                })}
              </nav>

              <div className="text-xs text-neutral-500">
                OKX V5 Public SWAP · Zero Mock Data
              </div>
            </div>

            {activeTab === 'radar' && (
              <RadarTab
                radar={hudState.radar}
                loading={loadingRadar}
                error={hudState.radarError}
                preferences={hudState.preferences}
                activeNarrativeId={activeNarrative?.id ?? null}
                onRefresh={() => void refreshLiveData(hudState.preferences.language)}
                onTogglePin={handleTogglePin}
                onToggleToken={handleToggleToken}
                onFocusOnG2={handleFocusOnG2}
              />
            )}

            {activeTab === 'session' && <SessionTab health={health} />}

            {activeTab === 'history' && <HistoryTab health={health} />}

            {activeTab === 'settings' && (
              <SettingsTab
                preferences={hudState.preferences}
                health={health}
                onChangeLanguage={handleChangeLanguage}
                onChangeNotional={handleChangeNotional}
                onTogglePin={handleTogglePin}
                onToggleToken={handleToggleToken}
              />
            )}
          </main>
        </div>
      </div>

      {/* Subtle floating feedback toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full bg-neutral-950 px-4 py-2 text-xs font-medium text-white shadow-lg md:bottom-6"
        >
          {toastMessage}
        </div>
      )}

      {/* Mobile Bottom 4-Tab Pill Nav */}
      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  )
}
