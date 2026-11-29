import {
  CheckCircle2,
  ChevronRight,
  Compass,
  Globe2,
  Server,
  XCircle,
} from 'lucide-react'
import { formatRelativeTime } from '../lib/format.ts'
import { cn } from '../lib/utils.ts'
import { ALLOWED_NOTIONALS, MAX_PINNED_NARRATIVES } from '../shared/catalog.ts'
import type {
  HealthResponse,
  LanguageCode,
  NotionalUsd,
  TraderPreferences,
} from '../shared/types.ts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card.tsx'
import { Separator } from './ui/separator.tsx'

export interface SettingsTabProps {
  preferences: TraderPreferences
  health: HealthResponse | null
  onChangeLanguage: (lang: LanguageCode) => void
  onChangeNotional: (notional: NotionalUsd) => void
  onOpenMarket: () => void
}

export function SettingsTab({
  preferences,
  health,
  onChangeLanguage,
  onChangeNotional,
  onOpenMarket,
}: SettingsTabProps) {
  const pinnedCount = preferences.pinnedNarrativeIds.length

  return (
    <div className="space-y-3.5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-neutral-950">Settings</h2>
        <p className="text-xs text-neutral-500">
          Language, default quick-order notional, and live backend health
        </p>
      </div>

      {/* Shortcut to Market for Narrative & Coin Watchlist */}
      <button
        type="button"
        onClick={onOpenMarket}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-neutral-200/80 bg-white p-4 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-neutral-300 cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-900">
            <Compass className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-semibold text-neutral-950">
              G2 Narratives & Coins ({pinnedCount}/{MAX_PINNED_NARRATIVES} Pinned)
            </div>
            <div className="text-xs text-neutral-500">
              Choose Narratives and coins to monitor in Market
            </div>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" />
      </button>

      {/* Language & Default Notional */}
      <Card>
        <CardHeader className="p-4 pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Globe2 className="h-4 w-4 text-neutral-700" />
            <span>Language & Quick-Order Default</span>
          </CardTitle>
          <CardDescription>
            Persisted to Even G2 storage and synced immediately to the live lens HUD.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 p-4 pt-0">
          <div>
            <div className="mb-2 text-xs font-medium text-neutral-700">
              Display & Sentiment Language
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { code: 'en', label: 'English', sub: 'HUD & Drivers' },
                  { code: 'id', label: 'Bahasa Indonesia', sub: 'HUD & Driver ID' },
                ] as const
              ).map(option => {
                const active = preferences.language === option.code
                return (
                  <button
                    key={option.code}
                    type="button"
                    onClick={() => onChangeLanguage(option.code)}
                    className={cn(
                      'rounded-xl border px-3 py-2.5 text-left transition cursor-pointer',
                      active
                        ? 'border-neutral-950 bg-neutral-950 text-white'
                        : 'border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50',
                    )}
                  >
                    <div className="text-xs font-semibold">{option.label}</div>
                    <div
                      className={cn(
                        'mt-0.5 text-[10.5px]',
                        active ? 'text-neutral-300' : 'text-neutral-500',
                      )}
                    >
                      {option.sub}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <Separator />

          <div>
            <div className="mb-2 text-xs font-medium text-neutral-700">
              Default Quick-Order Notional (OKX V5 Demo)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {ALLOWED_NOTIONALS.map(amount => {
                const active = preferences.defaultNotionalUsd === amount
                return (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => onChangeNotional(amount)}
                    className={cn(
                      'rounded-full border py-2 text-sm font-semibold tabular-nums transition cursor-pointer',
                      active
                        ? 'border-neutral-950 bg-neutral-950 text-white'
                        : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50',
                    )}
                  >
                    ${amount}
                  </button>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live System Health */}
      <Card>
        <CardHeader className="p-4 pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Server className="h-4 w-4 text-neutral-700" />
            <span>Live Backend Status</span>
          </CardTitle>
          <CardDescription>
            Direct telemetry from <code className="font-mono text-[11px]">GET /health</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 p-4 pt-0 text-xs">
          <StatusRow
            label="OKX V5 Public SWAP"
            ok={health?.okxPublicReachable ?? false}
            detail={health?.okxPublicReachable ? 'Reachable' : 'Checking'}
          />
          <StatusRow
            label="Groq LLM Sentiment"
            ok={health?.groqConfigured ?? false}
            detail={health?.groqConfigured ? 'Llama 3.3' : 'Live formula'}
          />
          <StatusRow
            label="OKX V5 Demo Keys"
            ok={health?.okxDemoConfigured ?? false}
            detail={health?.okxDemoConfigured ? 'Configured' : 'Not configured'}
          />
          <div className="flex items-center justify-between pt-1 text-[11px] text-neutral-500">
            <span>
              RSS Cache ({health?.rssHealthyFeeds ?? 0}/{health?.rssFeedCount ?? 4} feeds)
            </span>
            <span className="font-mono tabular-nums text-neutral-800">
              {health?.rssCacheTimestamp ? formatRelativeTime(health.rssCacheTimestamp) : 'Pending'}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function StatusRow({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-neutral-50 px-3 py-2">
      <div className="flex items-center gap-2 font-medium text-neutral-800">
        {ok ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
        ) : (
          <XCircle className="h-4 w-4 shrink-0 text-neutral-400" />
        )}
        <span>{label}</span>
      </div>
      <span className="text-[11px] text-neutral-500">{detail}</span>
    </div>
  )
}
