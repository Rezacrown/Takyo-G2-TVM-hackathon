import { Radio } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BottomNav, type CompanionTabId } from './components/BottomNav.tsx'
import { G2LensMirror } from './components/G2LensMirror.tsx'
import { HistoryTab } from './components/HistoryTab.tsx'
import { HomeTab } from './components/HomeTab.tsx'
import { MarketTab } from './components/MarketTab.tsx'
import { SettingsTab } from './components/SettingsTab.tsx'
import { TradeTab } from './components/TradeTab.tsx'
import { Badge } from './components/ui/badge.tsx'
import { getG2BridgeController, type G2ConnectionStatus } from './g2/bridge-controller.ts'
import type { HudGesture } from './g2/events.ts'
import { renderRadarHud } from './g2/renderer.ts'
import {
  applyAlertReceipt,
  applyTradeReceipt,
  applyVoiceIntent,
  createInitialHudState,
  focusPinnedNarrative,
  openConfirmGate,
  reduceHudEvent,
  selectActiveNarrative,
  selectLeadToken,
  updateHudPreferences,
  updateHudRadar,
  updateHudSession,
  type G2HudState,
} from './g2/state-machine.ts'
import {
  acknowledgeAlert,
  createAlert,
  deleteAlert,
  executeConfirmedTrade,
  fetchAlerts,
  fetchHealth,
  fetchHistory,
  fetchRadar,
  fetchSession,
  submitVoiceIntent,
} from './lib/api.ts'
import { uint8ArrayToBase64 } from './lib/base64.ts'
import {
  loadBrowserPreferences,
  parseStoredPreferences,
  PREFERENCES_STORAGE_KEY,
  saveBrowserPreferences,
} from './lib/preferences.ts'
import {
  sanitizeNotionalUsd,
  toggleNarrativeToken,
  togglePinnedNarrative,
} from './shared/catalog.ts'
import type {
  CreateAlertRequest,
  HealthResponse,
  HistoryResponse,
  LanguageCode,
  NarrativeId,
  PriceAlert,
  TradeProposal,
  TraderPreferences,
  VoiceIntentContext,
} from './shared/types.ts'

const POLL_INTERVAL_MS = 30_000

function concatPcmToBase64(chunks: Uint8Array[]): string {
  const totalLen = chunks.reduce((sum, c) => sum + c.byteLength, 0)
  const merged = new Uint8Array(totalLen)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return uint8ArrayToBase64(merged)
}

export function App() {
  const [activeTab, setActiveTab] = useState<CompanionTabId>('home')
  const [hudState, setHudState] = useState<G2HudState>(() =>
    createInitialHudState(loadBrowserPreferences()),
  )
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [history, setHistory] = useState<HistoryResponse | null>(null)
  const [alerts, setAlerts] = useState<PriceAlert[]>([])
  const [loadingRadar, setLoadingRadar] = useState(true)
  const [loadingTrading, setLoadingTrading] = useState(false)
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<G2ConnectionStatus>('connecting')
  const [connectionDetail, setConnectionDetail] = useState('Initializing Even G2 bridge...')
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const bridge = useMemo(() => getG2BridgeController(), [])
  const hudText = useMemo(() => renderRadarHud(hudState), [hudState])
  const hudStateRef = useRef(hudState)
  hudStateRef.current = hudState
  const latestHudTextRef = useRef(hudText)
  latestHudTextRef.current = hudText
  const pcmChunksRef = useRef<Uint8Array[]>([])
  const requestSeqRef = useRef(0)

  const showToast = useCallback((message: string) => {
    setToastMessage(message)
  }, [])

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => setToastMessage(null), 2_800)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  const persistPreferences = useCallback(
    (next: TraderPreferences) => {
      saveBrowserPreferences(next)
      bridge.writeStorage(PREFERENCES_STORAGE_KEY, JSON.stringify(next))
    },
    [bridge],
  )

  const buildVoiceContext = useCallback((): VoiceIntentContext => {
    const state = hudStateRef.current
    const active = selectActiveNarrative(state)
    const lead = selectLeadToken(state)
    return {
      activeNarrativeId: active?.id,
      activeSymbol: lead?.symbol,
      openPositions: state.session?.positions.map(p => ({
        symbol: p.symbol,
        side: p.side,
        notionalUsd: p.notionalUsd,
      })),
      defaultNotionalUsd: state.preferences.defaultNotionalUsd,
      language: state.preferences.language,
    }
  }, [])

  const refreshTradingData = useCallback(async () => {
    setLoadingTrading(true)
    try {
      const [sessionData, historyData, alertsData] = await Promise.all([
        fetchSession().catch(() => null),
        fetchHistory().catch(() => null),
        fetchAlerts().catch(() => null),
      ])
      if (sessionData) {
        setHudState(prev => updateHudSession(prev, sessionData))
      }
      if (historyData) setHistory(historyData)
      if (alertsData) setAlerts(alertsData.alerts)
    } finally {
      setLoadingTrading(false)
    }
  }, [])

  const runVoiceSubmission = useCallback(
    async (payload: { text?: string; audioBase64?: string; audioFormat?: 'pcm16' | 'webm' | 'wav' }) => {
      setVoiceBusy(true)
      try {
        const res = await submitVoiceIntent({
          ...payload,
          context: buildVoiceContext(),
        })
        setHudState(prev => applyVoiceIntent(prev, res))
        showToast(res.message)
      } finally {
        setVoiceBusy(false)
      }
    },
    [buildVoiceContext, showToast],
  )

  const applyGesture = useCallback(
    (gesture: HudGesture) => {
      const transition = reduceHudEvent(hudStateRef.current, gesture)
      hudStateRef.current = transition.state
      setHudState(transition.state)

      if (transition.effect === 'shutdown') {
        bridge.requestShutdown()
        showToast('2x Tap: Requested Even G2 system exit dialog')
      } else if (transition.effect === 'start-mic') {
        pcmChunksRef.current = []
        bridge.startGlassesMic()
      } else if (transition.effect === 'stop-mic-cancel') {
        bridge.stopGlassesMic()
        pcmChunksRef.current = []
      } else if (transition.effect === 'stop-mic-submit') {
        bridge.stopGlassesMic()
        const chunks = pcmChunksRef.current
        pcmChunksRef.current = []
        if (chunks.length === 0) {
          setHudState(prev =>
            applyVoiceIntent(prev, {
              ok: false,
              configured: Boolean(health?.groqConfigured),
              source: 'deterministic',
              transcript: '',
              message: 'No G2 mic audio captured — speak while holding temple touchpad.',
            }),
          )
        } else {
          const audioBase64 = concatPcmToBase64(chunks)
          void runVoiceSubmission({ audioBase64, audioFormat: 'pcm16' })
        }
      } else if (transition.effect === 'execute-trade' && transition.executeRequest) {
        const req = transition.executeRequest
        void executeConfirmedTrade(req)
          .catch(err => ({
            ok: false,
            configured: true,
            action: req.action,
            symbol: req.symbol,
            message: err instanceof Error ? err.message : 'Trade execution failed',
          }))
          .then(receipt => {
            setHudState(prev => applyTradeReceipt(prev, receipt))
            showToast(receipt.message)
            void refreshTradingData()
          })
      } else if (transition.effect === 'create-alert' && transition.alertRequest) {
        const req = transition.alertRequest
        void createAlert(req).then(res => {
          const msg = res.ok
            ? `ALERT ARMED · ${req.symbol}`
            : (res.message ?? 'Failed to arm Price Alert')
          setHudState(prev => applyAlertReceipt(prev, { ok: res.ok, message: msg }))
          showToast(msg)
          void refreshTradingData()
        })
      } else if (transition.effect === 'ack-alert' && transition.ackAlertId) {
        void acknowledgeAlert(transition.ackAlertId).then(() => {
          void refreshTradingData()
        })
      }
    },
    [bridge, health?.groqConfigured, refreshTradingData, runVoiceSubmission, showToast],
  )

  // Attach to singleton Even G2 Bridge (connects once even under React StrictMode).
  useEffect(() => {
    let active = true
    const detach = bridge.attach(latestHudTextRef.current, {
      onGesture: gesture => {
        if (active) applyGesture(gesture)
      },
      onAudioPcm: pcm => {
        if (active && hudStateRef.current.screen === 'voice-capture') {
          pcmChunksRef.current.push(new Uint8Array(pcm))
        }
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
      const [radarData, healthData, sessionData, historyData, alertsData] = await Promise.all([
        fetchRadar(lang),
        fetchHealth().catch(() => null),
        fetchSession().catch(() => null),
        fetchHistory().catch(() => null),
        fetchAlerts().catch(() => null),
      ])
      if (seq !== requestSeqRef.current) return
      setHudState(prev => {
        let next = updateHudRadar(prev, radarData, null)
        if (sessionData) next = updateHudSession(next, sessionData)
        return next
      })
      if (healthData) setHealth(healthData)
      if (historyData) setHistory(historyData)
      if (alertsData) setAlerts(alertsData.alerts)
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
    (amountUsd: number) => {
      const current = hudStateRef.current
      const sanitized = sanitizeNotionalUsd(amountUsd, health?.maxOrderUsd)
      const nextPrefs: TraderPreferences = { ...current.preferences, defaultNotionalUsd: sanitized }
      const nextState = updateHudPreferences(current, nextPrefs)
      hudStateRef.current = nextState
      setHudState(nextState)
      persistPreferences(nextPrefs)
      showToast(`Default quick-order set to $${sanitized} USD`)
    },
    [health?.maxOrderUsd, persistPreferences, showToast],
  )

  const handleFocusOnG2 = useCallback((narrativeId: NarrativeId) => {
    setHudState(prev => focusPinnedNarrative(prev, narrativeId))
  }, [])

  const handleProposeTrade = useCallback(
    (proposal: TradeProposal) => {
      const returnScreen = activeTab === 'trade' ? 'trading-session' : 'narrative-radar'
      const next = openConfirmGate(hudStateRef.current, proposal, returnScreen)
      hudStateRef.current = next
      setHudState(next)
      showToast('Confirm Gate opened on Even G2 — 1x Tap to confirm')
    },
    [activeTab, showToast],
  )

  const handleCreateAlert = useCallback(
    async (req: CreateAlertRequest) => {
      const res = await createAlert(req)
      if (res.ok) {
        showToast(`Price Alert armed for ${req.symbol}`)
        await refreshTradingData()
      } else {
        showToast(res.message ?? 'Could not arm Price Alert')
      }
    },
    [refreshTradingData, showToast],
  )

  const handleAckAlert = useCallback(
    (id: string) => {
      void acknowledgeAlert(id).then(() => {
        showToast('Alert acknowledged')
        void refreshTradingData()
      })
    },
    [refreshTradingData, showToast],
  )

  const handleDeleteAlert = useCallback(
    (id: string) => {
      void deleteAlert(id).then(() => {
        showToast('Price Alert deleted')
        void refreshTradingData()
      })
    },
    [refreshTradingData, showToast],
  )

  const activeNarrative = selectActiveNarrative(hudState)
  const leadToken = selectLeadToken(hudState)

  return (
    <div className="min-h-screen bg-[#ECECEF] text-neutral-950">
      {/* Unified centered mobile-width companion shell (identical clean layout on mobile & desktop) */}
      <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col bg-[#F7F7F8] sm:border-x sm:border-neutral-200/80 sm:shadow-[0_0_40px_rgba(0,0,0,0.06)]">
        {/* Shared Compact Top Brand Header */}
        <header className="flex items-center justify-between gap-3 px-4 pb-3 pt-5">
          <div>
            <p className="text-[11px] font-medium text-neutral-500">Even G2 · Track 03</p>
            <h1 className="text-xl font-bold tracking-tight text-neutral-950">Takyo</h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={health?.okxPublicReachable ? 'bull' : 'secondary'}>
              <Radio className="h-3 w-3" />
              <span>{health?.okxPublicReachable ? 'OKX Live' : 'Syncing'}</span>
            </Badge>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-950 text-[11px] font-bold text-white shadow-xs">
              TK
            </span>
          </div>
        </header>

        {/* Active Tab Main Content */}
        <main className="flex-1 space-y-4 px-4 pb-24">
          {activeTab !== 'home' && (
            <G2LensMirror
              hudText={hudText}
              screen={hudState.screen}
              confirmStatus={hudState.confirmStatus}
              connectionStatus={connectionStatus}
              connectionDetail={connectionDetail}
              lastGesture={hudState.lastGesture}
              pinnedCount={hudState.preferences.pinnedNarrativeIds.length}
              activeIndex={hudState.activePinnedIndex}
              showControls
              collapsible
              defaultCollapsed
              onSimulateGesture={applyGesture}
            />
          )}

          {activeTab === 'home' && (
            <HomeTab
              radar={hudState.radar}
              session={hudState.session}
              loading={loadingRadar}
              voiceBusy={voiceBusy}
              error={hudState.radarError}
              preferences={hudState.preferences}
              activeNarrative={activeNarrative}
              activeSymbol={leadToken?.symbol}
              activePinnedIndex={hudState.activePinnedIndex}
              screen={hudState.screen}
              confirmStatus={hudState.confirmStatus}
              lastGesture={hudState.lastGesture}
              hudText={hudText}
              connectionStatus={connectionStatus}
              connectionDetail={connectionDetail}
              onSimulateGesture={applyGesture}
              onSubmitVoiceText={text => void runVoiceSubmission({ text })}
              onSubmitVoiceAudio={(audioBase64, format) =>
                void runVoiceSubmission({ audioBase64, audioFormat: format })
              }
              onVoiceError={showToast}
              onFocusOnG2={handleFocusOnG2}
              onOpenMarket={() => setActiveTab('market')}
              onOpenTrade={() => setActiveTab('trade')}
              onRefresh={() => void refreshLiveData(hudState.preferences.language)}
            />
          )}

          {activeTab === 'market' && (
            <MarketTab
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

          {activeTab === 'trade' && (
            <TradeTab
              session={hudState.session}
              alerts={alerts}
              loading={loadingTrading}
              preferences={hudState.preferences}
              activeNarrative={activeNarrative}
              leadToken={leadToken}
              onRefresh={() => void refreshTradingData()}
              onProposeTrade={handleProposeTrade}
              onCreateAlert={handleCreateAlert}
              onAckAlert={handleAckAlert}
              onDeleteAlert={handleDeleteAlert}
            />
          )}

          {activeTab === 'history' && (
            <HistoryTab
              history={history}
              loading={loadingTrading}
              onRefresh={() => void refreshTradingData()}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              preferences={hudState.preferences}
              health={health}
              onChangeLanguage={handleChangeLanguage}
              onChangeNotional={handleChangeNotional}
              onOpenMarket={() => setActiveTab('market')}
            />
          )}
        </main>
      </div>

      {/* Floating Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-40 max-w-[390px] -translate-x-1/2 rounded-full bg-neutral-950 px-4 py-2 text-center text-xs font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}

      {/* Unified Centered 5-Tab Bottom Pill Navigation */}
      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  )
}
