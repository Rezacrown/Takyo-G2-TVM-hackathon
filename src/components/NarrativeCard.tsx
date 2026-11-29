import { ChevronDown, ChevronUp, Eye, EyeOff, ExternalLink, Newspaper, Pin } from 'lucide-react'
import { useState } from 'react'
import {
  formatFundingRate,
  formatRelativeTime,
  formatSignedPercent,
  formatUsdPrice,
} from '../lib/format.ts'
import { cn } from '../lib/utils.ts'
import type { NarrativeId, NarrativeSnapshot } from '../shared/types.ts'
import { Badge } from './ui/badge.tsx'
import { Card } from './ui/card.tsx'

export interface NarrativeCardProps {
  narrative: NarrativeSnapshot
  isPinned: boolean
  isActiveOnG2: boolean
  canPinMore: boolean
  canUnpin: boolean
  enabledTokens: string[]
  onTogglePin: (narrativeId: NarrativeId) => void
  onToggleToken: (narrativeId: NarrativeId, symbol: string) => void
  onFocusOnG2: (narrativeId: NarrativeId) => void
}

export function NarrativeCard({
  narrative,
  isPinned,
  isActiveOnG2,
  canPinMore,
  canUnpin,
  enabledTokens,
  onTogglePin,
  onToggleToken,
  onFocusOnG2,
}: NarrativeCardProps) {
  const [newsOpen, setNewsOpen] = useState(false)

  const directionVariant =
    narrative.sentimentDirection === 'BULL'
      ? 'bull'
      : narrative.sentimentDirection === 'BEAR'
        ? 'bear'
        : 'neutral'

  const barColor =
    narrative.sentimentDirection === 'BULL'
      ? 'bg-emerald-600'
      : narrative.sentimentDirection === 'BEAR'
        ? 'bg-red-500'
        : 'bg-neutral-500'

  const pinDisabled = isPinned ? !canUnpin : !canPinMore

  return (
    <Card
      className={cn(
        'overflow-hidden transition-all',
        isActiveOnG2 && 'border-neutral-900 ring-1 ring-neutral-900/10',
      )}
    >
      <div className="p-4 sm:p-5">
        {/* Top Row: Narrative Name + Score + Pin Button */}
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (isPinned) onFocusOnG2(narrative.id)
            }}
            className={cn(
              'min-w-0 text-left',
              isPinned ? 'cursor-pointer group' : 'cursor-default',
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15px] font-semibold tracking-tight text-neutral-950 group-hover:underline">
                {narrative.name}
              </h3>
              <Badge variant={directionVariant}>
                {narrative.sentimentScore} · {narrative.sentimentDirection}
              </Badge>
              {isActiveOnG2 && (
                <Badge variant="default" className="text-[10px]">
                  On G2
                </Badge>
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600">{narrative.driver}</p>
          </button>

          <button
            type="button"
            disabled={pinDisabled}
            onClick={() => onTogglePin(narrative.id)}
            title={
              isPinned
                ? canUnpin
                  ? 'Unpin from G2 rotation'
                  : 'Keep at least 1 Pinned Narrative'
                : canPinMore
                  ? 'Pin to G2 rotation'
                  : 'Max 5 Pinned Narratives reached'
            }
            className={cn(
              'inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40',
              isPinned
                ? 'border-neutral-900 bg-neutral-950 text-white hover:bg-neutral-800'
                : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100',
            )}
          >
            <Pin className="h-3 w-3" />
            <span>{isPinned ? 'Pinned' : 'Pin'}</span>
          </button>
        </div>

        {/* Sentiment bar + Sector summary metrics */}
        <div className="mt-3.5 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100">
            <div
              className={cn('h-full rounded-full transition-all duration-300', barColor)}
              style={{ width: `${Math.max(4, Math.min(100, narrative.sentimentScore))}%` }}
            />
          </div>
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <span
              className={cn(
                'font-semibold',
                narrative.avgChange24hPct >= 0 ? 'text-emerald-600' : 'text-red-600',
              )}
            >
              {formatSignedPercent(narrative.avgChange24hPct)}
            </span>
            <span className="text-neutral-400">·</span>
            <span className="text-neutral-500">
              Fund <span className="font-medium text-neutral-800">{formatFundingRate(narrative.avgFundingRate)}</span>
            </span>
          </div>
        </div>

        {/* Live OKX SWAP Tokens (click to toggle G2 visibility) */}
        <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {narrative.tokens.map(token => {
            const visibleOnG2 = enabledTokens.includes(token.symbol)
            const isOnlyToken = visibleOnG2 && enabledTokens.length <= 1
            const isUp = token.change24hPct >= 0

            return (
              <button
                key={token.instId}
                type="button"
                disabled={isOnlyToken}
                onClick={() => onToggleToken(narrative.id, token.symbol)}
                title={
                  visibleOnG2
                    ? isOnlyToken
                      ? 'Keep at least 1 token visible on G2'
                      : `Hide ${token.symbol} from G2 lens`
                    : `Show ${token.symbol} on G2 lens`
                }
                className={cn(
                  'flex flex-col items-start rounded-xl border px-3 py-2 text-left transition cursor-pointer disabled:cursor-default',
                  visibleOnG2
                    ? 'border-neutral-200/90 bg-neutral-50/70 hover:border-neutral-300'
                    : 'border-dashed border-neutral-200 bg-white opacity-55 hover:opacity-85',
                )}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-neutral-900">{token.symbol}</span>
                  {visibleOnG2 ? (
                    <Eye className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <EyeOff className="h-3 w-3 text-neutral-400" />
                  )}
                </div>
                <div className="mt-1 text-sm font-semibold tracking-tight text-neutral-950 tabular-nums">
                  {formatUsdPrice(token.price)}
                </div>
                <div
                  className={cn(
                    'text-[11px] font-medium tabular-nums',
                    isUp ? 'text-emerald-600' : 'text-red-600',
                  )}
                >
                  {formatSignedPercent(token.change24hPct)}
                </div>
              </button>
            )
          })}
        </div>

        {/* Expandable Live RSS Headlines */}
        <div className="mt-3.5 border-t border-neutral-100 pt-2.5">
          <button
            type="button"
            onClick={() => setNewsOpen(prev => !prev)}
            className="flex w-full items-center justify-between text-xs font-medium text-neutral-600 hover:text-neutral-950 cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Newspaper className="h-3.5 w-3.5 text-neutral-400" />
              <span>
                Live RSS Headlines ({narrative.news.length})
              </span>
            </span>
            {newsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          {newsOpen && (
            <div className="mt-2.5 space-y-2">
              {narrative.news.length === 0 ? (
                <p className="rounded-xl bg-neutral-50 px-3 py-2 text-xs text-neutral-500">
                  No direct RSS headline match in the current 5-minute window — sentiment is driven by live OKX SWAP momentum and funding rates.
                </p>
              ) : (
                narrative.news.map(item => (
                  <a
                    key={item.id}
                    href={item.link || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-start justify-between gap-2 rounded-xl bg-neutral-50/90 px-3 py-2 text-xs transition hover:bg-neutral-100"
                  >
                    <div className="min-w-0">
                      <p className="font-medium leading-snug text-neutral-900">{item.title}</p>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-neutral-500">
                        <span className="font-medium text-neutral-700">{item.source}</span>
                        <span>·</span>
                        <span>{formatRelativeTime(item.publishedAt)}</span>
                      </div>
                    </div>
                    <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
                  </a>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
