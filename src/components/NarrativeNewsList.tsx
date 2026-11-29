import { ChevronDown, ChevronUp, ExternalLink, Newspaper } from 'lucide-react'
import { useState } from 'react'
import { formatRelativeTime } from '../lib/format.ts'
import type { NewsItem, SentimentDirection } from '../shared/types.ts'
import { Badge } from './ui/badge.tsx'

const BADGE_MAP: Record<SentimentDirection, 'bull' | 'bear' | 'neutral'> = {
  BULL: 'bull',
  BEAR: 'bear',
  NEUTRAL: 'neutral',
}

export function NarrativeNewsList({ news }: { news: NewsItem[] }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="mt-3 border-t border-neutral-100 pt-2.5">
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        className="flex w-full items-center justify-between text-xs font-medium text-neutral-600 hover:text-neutral-950 cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <Newspaper className="h-3.5 w-3.5 text-neutral-400" />
          <span>Live RSS Headlines ({news.length})</span>
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div className="mt-2.5 space-y-2">
          {news.length === 0 ? (
            <p className="rounded-xl bg-neutral-50 px-3 py-2 text-xs text-neutral-500">
              No direct RSS headline match in the current 5-minute window — sentiment is derived
              from live OKX SWAP momentum and funding rates.
            </p>
          ) : (
            news.map(item => (
              <a
                key={item.id}
                href={item.link || '#'}
                target="_blank"
                rel="noreferrer"
                className="flex items-start justify-between gap-2 rounded-xl bg-neutral-50/90 px-3 py-2 text-xs transition hover:bg-neutral-100"
              >
                <div className="min-w-0">
                  <p className="font-medium leading-snug text-neutral-900">{item.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-neutral-500">
                    <Badge variant={BADGE_MAP[item.sentiment]} className="px-1.5 py-0 text-[9.5px]">
                      {item.sentiment}
                    </Badge>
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
  )
}
