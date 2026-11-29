import {
  AlertCircle,
  CandlestickChart,
  Compass,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { G2LensMirror } from '../components/G2LensMirror.tsx'
import { VoiceBar } from '../components/VoiceBar.tsx'
import { PinnedNarrativesCard } from '../components/home/PinnedNarrativesCard.tsx'
import { Badge } from '../components/ui/badge.tsx'
import { Button } from '../components/ui/button.tsx'
import { Card } from '../components/ui/card.tsx'
import type { G2ConnectionStatus } from '../g2/bridge-controller.ts'
import type { HudGesture } from '../g2/events.ts'
import type { ConfirmStatus, HudScreen } from '../g2/state-machine.ts'
import { formatSignedPercent } from '../lib/format.ts'
import { cn } from '../lib/utils.ts'
import type {
  NarrativeId,
  NarrativeSnapshot,
  RadarResponse,
  SessionResponse,
  TraderPreferences,
} from '../shared/types.ts'

export interface HomePageProps {
  radar: RadarResponse | null
  session: SessionResponse | null
  loading: boolean
  voiceBusy: boolean
  error: string | null
  preferences: TraderPreferences
  activeNarrative: NarrativeSnapshot | null
  activeSymbol?: string
  activePinnedIndex: number
  screen: HudScreen
  confirmStatus: ConfirmStatus
  lastGesture: string
  hudText: string
  connectionStatus: G2ConnectionStatus
  connectionDetail: string
  onSimulateGesture: (gesture: HudGesture) => void
  onSubmitVoiceText: (text: string) => void
  onSubmitVoiceAudio: (audioBase64: string, format: 'webm') => void
  onVoiceError: (message: string) => void
  onFocusOnG2: (narrativeId: NarrativeId) => void
  onOpenMarket: () => void
  onOpenTrade: () => void
  onRefresh: () => void
}

export function HomePage({
  radar,
  session,
  loading,
  voiceBusy,
  error,
  preferences,
  activeNarrative,
  activeSymbol,
  activePinnedIndex,
  screen,
  confirmStatus,
  lastGesture,
  hudText,
  connectionStatus,
  connectionDetail,
  onSimulateGesture,
  onSubmitVoiceText,
  onSubmitVoiceAudio,
  onVoiceError,
  onFocusOnG2,
  onOpenMarket,
  onOpenTrade,
  onRefresh,
}: HomePageProps) {
  const demoConfigured = Boolean(session?.configured && session.account)
  const equityUsd = session?.account?.totalEquityUsd ?? 0
  const uplUsd = session?.account?.unrealizedPnlUsd ?? 0

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutral-500">
            {demoConfigured ? 'OKX Demo Equity' : 'OKX V5 Demo Balance'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700">
            <span>{preferences.language.toUpperCase()}</span>
            <span>·</span>
            <span className="tabular-nums">${preferences.defaultNotionalUsd}</span>
          </span>
        </div>

        {demoConfigured ? (
          <div className="mt-1.5 flex items-baseline justify-between gap-3">
            <div>
              <div className="text-3xl font-bold tracking-tight text-neutral-950 tabular-nums">
                ${equityUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div
                className={cn(
                  'mt-0.5 inline-flex items-center gap-1 text-xs font-semibold tabular-nums',
                  uplUsd >= 0 ? 'text-emerald-600' : 'text-red-600',
                )}
              >
                {uplUsd >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                <span>
                  {uplUsd >= 0 ? '+' : '-'}${Math.abs(uplUsd).toFixed(2)} uPnL ({session?.positions.length ?? 0} open)
                </span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-neutral-500">On G2</div>
              <div className="text-sm font-semibold text-neutral-900">
                {activeNarrative?.name ?? '--'}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-1.5 flex items-baseline justify-between gap-3">
            <div>
              <div className="text-2xl font-bold tracking-tight text-neutral-950 tabular-nums">
                {activeNarrative ? `${activeNarrative.sentimentScore}/100` : '--/100'}
              </div>
              <div className="mt-1">
                {session?.configured && session.error ? (
                  <Badge variant="bear" className="text-[10px]">
                    OKX Demo API error
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">
                    Demo keys not configured
                  </Badge>
                )}
              </div>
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
                  <span>{formatSignedPercent(activeNarrative.avgChange24hPct)} (24h)</span>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" onClick={onOpenTrade} className="h-9 rounded-full">
            <CandlestickChart className="h-3.5 w-3.5" />
            <span>Trading Session</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={onOpenMarket} className="h-9 rounded-full">
            <Compass className="h-3.5 w-3.5" />
            <span>Curate Market</span>
          </Button>
        </div>
      </Card>

      <G2LensMirror
        hudText={hudText}
        screen={screen}
        confirmStatus={confirmStatus}
        connectionStatus={connectionStatus}
        connectionDetail={connectionDetail}
        lastGesture={lastGesture}
        pinnedCount={preferences.pinnedNarrativeIds.length}
        activeIndex={activePinnedIndex}
        showControls
        onSimulateGesture={onSimulateGesture}
      />

      <VoiceBar
        language={preferences.language}
        activeSymbol={activeSymbol}
        busy={voiceBusy}
        onSubmitText={onSubmitVoiceText}
        onSubmitAudio={onSubmitVoiceAudio}
        onError={onVoiceError}
      />

      {error && (
        <Card className="border-red-200 bg-red-50/70 p-4">
          <div className="flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <div className="font-semibold">Live market feed unavailable</div>
              <p className="mt-0.5 text-red-700">{error}</p>
            </div>
          </div>
        </Card>
      )}

      <PinnedNarrativesCard
        radar={radar}
        loading={loading}
        error={error}
        preferences={preferences}
        activeNarrative={activeNarrative}
        onFocusOnG2={onFocusOnG2}
        onOpenMarket={onOpenMarket}
        onRefresh={onRefresh}
      />
    </div>
  )
}
