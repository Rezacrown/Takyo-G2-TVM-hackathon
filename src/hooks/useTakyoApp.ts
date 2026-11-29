import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getG2BridgeController, type G2ConnectionStatus } from '../g2/bridge-controller.ts'
import type { HudGesture } from '../g2/events.ts'
import { renderRadarHud } from '../g2/renderer.ts'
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
} from '../g2/state-machine.ts'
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
} from '../lib/api.ts'
import { uint8ArrayToBase64 } from '../lib/base64.ts'
import {
  loadBrowserPreferences,
  parseStoredPreferences,
  PREFERENCES_STORAGE_KEY,
  saveBrowserPreferences,
} from '../lib/preferences.ts'
import type { AppRouteId } from '../lib/router.ts'
import type {
  CreateAlertRequest,
  HealthResponse,
  HistoryResponse,
  LanguageCode,
  NarrativeId,
  PriceAlert,
  TradeProposal,
  VoiceIntentContext,
} from '../shared/types.ts'
import { useTakyoPreferences } from './useTakyoPreferences.ts'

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

export function useTakyoApp(activeRoute: AppRouteId) {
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

  const showToast = useCallback((message: string) => setToastMessage(message), [])

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => setToastMessage(null), 2_800)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  const prefHandlers = useTakyoPreferences({
    bridge,
    hudStateRef,
    setHudState,
    maxOrderUsd: health?.maxOrderUsd,
    showToast,
  })

  const buildVoiceContext = useCallback((): VoiceIntentContext => {
    const state = hudStateRef.current
    return {
      activeNarrativeId: selectActiveNarrative(state)?.id,
      activeSymbol: selectLeadToken(state)?.symbol,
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
      if (sessionData) setHudState(prev => updateHudSession(prev, sessionData))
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
        const res = await submitVoiceIntent({ ...payload, context: buildVoiceContext() })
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
          void runVoiceSubmission({ audioBase64: concatPcmToBase64(chunks), audioFormat: 'pcm16' })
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
          const msg = res.ok ? `ALERT ARMED · ${req.symbol}` : (res.message ?? 'Failed to arm Price Alert')
          setHudState(prev => applyAlertReceipt(prev, { ok: res.ok, message: msg }))
          showToast(msg)
          void refreshTradingData()
        })
      } else if (transition.effect === 'ack-alert' && transition.ackAlertId) {
        void acknowledgeAlert(transition.ackAlertId).then(() => void refreshTradingData())
      }
    },
    [bridge, health?.groqConfigured, refreshTradingData, runVoiceSubmission, showToast],
  )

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
        if (!active) return
        setConnectionStatus(status)
        setConnectionDetail(detail)
        if (status === 'connected') bridge.render(latestHudTextRef.current)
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
      const msg = err instanceof Error ? err.message : 'Unable to fetch live OKX radar'
      setHudState(prev => updateHudRadar(prev, prev.radar, msg))
    } finally {
      if (seq === requestSeqRef.current) setLoadingRadar(false)
    }
  }, [])

  useEffect(() => {
    void refreshLiveData(hudState.preferences.language)
    const interval = window.setInterval(() => {
      void refreshLiveData(hudState.preferences.language)
    }, POLL_INTERVAL_MS)
    return () => window.clearInterval(interval)
  }, [hudState.preferences.language, refreshLiveData])

  const handleFocusOnG2 = useCallback((narrativeId: NarrativeId) => {
    setHudState(prev => focusPinnedNarrative(prev, narrativeId))
  }, [])

  const handleProposeTrade = useCallback(
    (proposal: TradeProposal) => {
      const returnScreen = activeRoute === 'trade' ? 'trading-session' : 'narrative-radar'
      const next = openConfirmGate(hudStateRef.current, proposal, returnScreen)
      hudStateRef.current = next
      setHudState(next)
      showToast('Confirm Gate opened on Even G2 — 1x Tap to confirm')
    },
    [activeRoute, showToast],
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

  return {
    hudState,
    hudText,
    health,
    history,
    alerts,
    loadingRadar,
    loadingTrading,
    voiceBusy,
    connectionStatus,
    connectionDetail,
    toastMessage,
    activeNarrative: selectActiveNarrative(hudState),
    leadToken: selectLeadToken(hudState),
    showToast,
    applyGesture,
    runVoiceSubmission,
    refreshLiveData,
    refreshTradingData,
    ...prefHandlers,
    handleFocusOnG2,
    handleProposeTrade,
    handleCreateAlert,
    handleAckAlert,
    handleDeleteAlert,
  }
}
