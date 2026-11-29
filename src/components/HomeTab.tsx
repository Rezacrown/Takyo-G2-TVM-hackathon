import {
  AlertCircle,
  CandlestickChart,
  ChevronRight,
  Compass,
  Newspaper,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import type { G2ConnectionStatus } from '../g2/bridge-controller.ts'
import type { HudGesture } from '../g2/events.ts'
import type { ConfirmStatus, HudScreen } from '../g2/state-machine.ts'
import { formatRelativeTime, formatSignedPercent } from '../lib/format.ts'
import { cn } from '../lib/utils.ts'
import { MAX_PINNED_NARRATIVES } from '../shared/catalog.ts'
import type {
  NarrativeId,
  NarrativeSnapshot,
  RadarResponse,
  SessionResponse,
  TraderPreferences,
} from '../shared/types.ts'
import { G2LensMirror } from './G2LensMirror.tsx'
import { VoiceBar } from './VoiceBar.tsx'
import { Badge } from './ui/badge.tsx'
import { Button } from './ui/button.tsx'
import { Card } from './ui/card.tsx'

export interface HomeTabProps {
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

export function HomeTab({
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
}: HomeTabProps) {
  const pinnedNarratives: NarrativeSnapshot[] = radar
    ? preferences.pinnedNarrativeIds
        .map(id => radar.narratives.find(n => n.id === id))
        .filter((item): item is NarrativeSnapshot => Boolean(item))
    : []

  const demoConfigured = Boolean(session?.configured && session.account)
  const equityUsd = session?.account?.totalEquityUsd ?? 0
  const uplUsd = session?.account?.unrealizedPnlUsd ?? 0

  return (
    <div className="space-y-4">
      {/* Hero Balance / Narrative Card modeled after docs/design/webview-reference.png */}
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

        {/* Crisp Action Pill Row modeled after webview-reference.png */}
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

      {/* Signature Jet-Black Live G2 Lens Mirror */}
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

      {/* Hold-to-Speak Mic + Quick Voice Intent Bar -> Confirm Gate */}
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

      {/* Pinned Narratives Glance Feed */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 pt-1">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-neutral-950">
              Pinned on G2 ({preferences.pinnedNarrativeIds.length}/{MAX_PINNED_NARRATIVES})
            </h2>
            <p className="text-[11px] text-neutral-500">
              {radar
                ? `Live OKX SWAP · RSS ${radar.rssHealthyFeeds}/${radar.rssFeedCount} · ${formatRelativeTime(radar.updatedAt)}`
                : 'Syncing live OKX SWAP & RSS feeds...'}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="icon"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh live radar"
              className="h-8 w-8"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            </Button>
            <button
              type="button"
              onClick={onOpenMarket}
              className="inline-flex items-center gap-0.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-neutral-600 transition hover:bg-neutral-200/60 hover:text-neutral-950 cursor-pointer"
            >
              <span>Manage</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {!radar && loading && !error && (
          <div className="space-y-2.5">
            {[0, 1, 2].map(idx => (
              <Card key={idx} className="p-4">
                <div className="h-4 w-32 animate-pulse rounded bg-neutral-200" />
                <div className="mt-2 h-3 w-3/4 animate-pulse rounded bg-neutral-100" />
              </Card>
            ))}
          </div>
        )}

        <div className="space-y-2.5">
          {pinnedNarratives.map(narrative => {
            const isActive = activeNarrative?.id === narrative.id
            const enabledTokens = preferences.enabledTokensByNarrative[narrative.id] ?? []
            const directionVariant =
              narrative.sentimentDirection === 'BULL'
                ? 'bull'
                : narrative.sentimentDirection === 'BEAR'
                  ? 'bear'
                  : 'neutral'
            const newsVariant =
              narrative.newsSentiment.direction === 'BULL'
                ? 'bull'
                : narrative.newsSentiment.direction === 'BEAR'
                  ? 'bear'
                  : 'neutral'

            return (
              <button
                key={narrative.id}
                type="button"
                onClick={() => onFocusOnG2(narrative.id)}
                className={cn(
                  'block w-full rounded-2xl border bg-white p-3.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-neutral-300 active:scale-[0.99] cursor-pointer',
                  isActive
                    ? 'border-neutral-900 ring-1 ring-neutral-900/10'
                    : 'border-neutral-200/80',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-neutral-950">
                        {narrative.name}
                      </span>
                      <Badge variant={directionVariant} className="px-2 py-0 text-[10px]">
                        {narrative.sentimentScore} {narrative.sentimentDirection}
                      </Badge>
                      {isActive && (
                        <Badge variant="default" className="px-2 py-0 text-[10px]">
                          On G2
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs text-neutral-600">{narrative.driver}</p>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    <div
                      className={cn(
                        'text-sm font-semibold',
                        narrative.avgChange24hPct >= 0 ? 'text-emerald-600' : 'text-red-600',
                      )}
                    >
                      {formatSignedPercent(narrative.avgChange24hPct)}
                    </div>
                    <div className="text-[10px] text-neutral-400">24h avg</div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-neutral-100 pt-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {enabledTokens.map(symbol => (
                      <span
                        key={symbol}
                        className="rounded-md bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-neutral-700"
                      >
                        {symbol}
                      </span>
                    ))}
                  </div>

                  <span className="inline-flex items-center gap-1 text-[10px] text-neutral-500">
                    <Newspaper className="h-3 w-3 text-neutral-400" />
                    <Badge variant={newsVariant} className="px-1.5 py-0 text-[9.5px]">
                      {narrative.newsSentiment.totalCount > 0
                        ? `News ${narrative.newsSentiment.direction} (${narrative.newsSentiment.totalCount})`
                        : 'Market-driven'}
                    </Badge>
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}
