import { AlertCircle, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { formatRelativeTime } from '../lib/format.ts'
import { cn } from '../lib/utils.ts'
import { ALL_CATALOG_SYMBOLS, MAX_PINNED_NARRATIVES, MIN_PINNED_NARRATIVES } from '../shared/catalog.ts'
import type { NarrativeId, RadarResponse, TraderPreferences } from '../shared/types.ts'
import { NarrativeCard } from './NarrativeCard.tsx'
import { Badge } from './ui/badge.tsx'
import { Button } from './ui/button.tsx'
import { Card } from './ui/card.tsx'

export interface MarketTabProps {
  radar: RadarResponse | null
  loading: boolean
  error: string | null
  preferences: TraderPreferences
  activeNarrativeId: NarrativeId | null
  onRefresh: () => void
  onTogglePin: (narrativeId: NarrativeId) => void
  onToggleToken: (narrativeId: NarrativeId, symbol: string) => void
  onFocusOnG2: (narrativeId: NarrativeId) => void
}

export function MarketTab({
  radar,
  loading,
  error,
  preferences,
  activeNarrativeId,
  onRefresh,
  onTogglePin,
  onToggleToken,
  onFocusOnG2,
}: MarketTabProps) {
  const [filter, setFilter] = useState<'all' | 'pinned'>('all')
  const pinnedSet = new Set(preferences.pinnedNarrativeIds)
  const pinnedCount = preferences.pinnedNarrativeIds.length

  const visibleNarratives = radar
    ? radar.narratives.filter(n => (filter === 'pinned' ? pinnedSet.has(n.id) : true))
    : []

  // Keep pinned Narratives first in their active G2 rotation order.
  const orderedNarratives = [...visibleNarratives].sort((a, b) => {
    const aPinned = pinnedSet.has(a.id) ? 0 : 1
    const bPinned = pinnedSet.has(b.id) ? 0 : 1
    if (aPinned !== bPinned) return aPinned - bPinned
    return preferences.pinnedNarrativeIds.indexOf(a.id) - preferences.pinnedNarrativeIds.indexOf(b.id)
  })

  return (
    <div className="space-y-3.5">
      {/* Header & Filter Pills */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-neutral-950">Market</h2>
          <p className="text-xs text-neutral-500">
            Pin {MIN_PINNED_NARRATIVES}–{MAX_PINNED_NARRATIVES} Narratives & toggle coins for Even G2
          </p>
        </div>

        <Button
          variant="secondary"
          size="icon"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh live market data"
          className="h-8 w-8 shrink-0"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
        </Button>
      </div>

      {/* Filter Segmented Control + Live Metadata */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full border border-neutral-200 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer',
              filter === 'all' ? 'bg-neutral-950 text-white' : 'text-neutral-600 hover:text-neutral-950',
            )}
          >
            All 8
          </button>
          <button
            type="button"
            onClick={() => setFilter('pinned')}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer',
              filter === 'pinned' ? 'bg-neutral-950 text-white' : 'text-neutral-600 hover:text-neutral-950',
            )}
          >
            Pinned ({pinnedCount}/{MAX_PINNED_NARRATIVES})
          </button>
        </div>

        {radar && (
          <div className="flex items-center gap-1.5 text-[10.5px] text-neutral-500">
            <Badge variant="outline" className="px-2 py-0.5 text-[10px]">
              {radar.sentimentSource === 'groq' ? 'Groq LLM' : 'Live Formula'}
            </Badge>
            <Badge variant="outline" className="px-2 py-0.5 text-[10px]">
              RSS {radar.rssHealthyFeeds}/{radar.rssFeedCount}
            </Badge>
          </div>
        )}
      </div>

      {radar && (
        <div className="flex items-center justify-between text-[11px] text-neutral-500">
          <span>{ALL_CATALOG_SYMBOLS.length} live OKX V5 Demo SWAP pairs</span>
          <span className="tabular-nums">Updated {formatRelativeTime(radar.updatedAt)}</span>
        </div>
      )}

      {/* Honest Error State (Zero Mock Fallback) */}
      {error && (
        <Card className="border-red-200 bg-red-50/70 p-4">
          <div className="flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <div className="font-semibold">Live market feed unavailable</div>
              <p className="mt-0.5 text-red-700">
                {error}. Takyo does not display synthetic mock prices — retry once the OKX public API is reachable.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Loading Skeleton */}
      {!radar && loading && !error && (
        <div className="space-y-3">
          {[0, 1, 2].map(idx => (
            <Card key={idx} className="p-4">
              <div className="h-4 w-32 animate-pulse rounded bg-neutral-200" />
              <div className="mt-2 h-3 w-full animate-pulse rounded bg-neutral-100" />
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[0, 1, 2, 3].map(tile => (
                  <div key={tile} className="h-14 animate-pulse rounded-xl bg-neutral-100" />
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* 8 Narrative Cards */}
      <div className="space-y-3">
        {orderedNarratives.map(narrative => (
          <NarrativeCard
            key={narrative.id}
            narrative={narrative}
            isPinned={pinnedSet.has(narrative.id)}
            isActiveOnG2={activeNarrativeId === narrative.id}
            canPinMore={pinnedCount < MAX_PINNED_NARRATIVES}
            canUnpin={pinnedCount > MIN_PINNED_NARRATIVES}
            enabledTokens={preferences.enabledTokensByNarrative[narrative.id] ?? []}
            onTogglePin={onTogglePin}
            onToggleToken={onToggleToken}
            onFocusOnG2={onFocusOnG2}
          />
        ))}
      </div>
    </div>
  )
}
