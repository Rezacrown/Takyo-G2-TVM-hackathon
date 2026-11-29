import { ChevronRight, Newspaper, RefreshCw } from 'lucide-react'
import { formatRelativeTime, formatSignedPercent } from '../../lib/format.ts'
import { cn } from '../../lib/utils.ts'
import { MAX_PINNED_NARRATIVES } from '../../shared/catalog.ts'
import type {
  NarrativeId,
  NarrativeSnapshot,
  RadarResponse,
  TraderPreferences,
} from '../../shared/types.ts'
import { Badge } from '../ui/badge.tsx'
import { Button } from '../ui/button.tsx'
import { Card } from '../ui/card.tsx'

export interface PinnedNarrativesCardProps {
  radar: RadarResponse | null
  loading: boolean
  error: string | null
  preferences: TraderPreferences
  activeNarrative: NarrativeSnapshot | null
  onFocusOnG2: (narrativeId: NarrativeId) => void
  onOpenMarket: () => void
  onRefresh: () => void
}

export function PinnedNarrativesCard({
  radar,
  loading,
  error,
  preferences,
  activeNarrative,
  onFocusOnG2,
  onOpenMarket,
  onRefresh,
}: PinnedNarrativesCardProps) {
  const pinnedNarratives: NarrativeSnapshot[] = radar
    ? preferences.pinnedNarrativeIds
        .map(id => radar.narratives.find(n => n.id === id))
        .filter((item): item is NarrativeSnapshot => Boolean(item))
    : []

  return (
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
                isActive ? 'border-neutral-900 ring-1 ring-neutral-900/10' : 'border-neutral-200/80',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-neutral-950">{narrative.name}</span>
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
  )
}
