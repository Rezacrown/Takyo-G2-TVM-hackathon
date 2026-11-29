import { CheckCircle2, Globe2, Server, SlidersHorizontal, XCircle } from 'lucide-react'
import { formatRelativeTime } from '../lib/format.ts'
import { cn } from '../lib/utils.ts'
import {
  ALLOWED_NOTIONALS,
  MAX_PINNED_NARRATIVES,
  MIN_PINNED_NARRATIVES,
  NARRATIVE_CATALOG,
} from '../shared/catalog.ts'
import type {
  HealthResponse,
  LanguageCode,
  NarrativeId,
  NotionalUsd,
  TraderPreferences,
} from '../shared/types.ts'
import { Badge } from './ui/badge.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card.tsx'
import { Separator } from './ui/separator.tsx'
import { Switch } from './ui/switch.tsx'

export interface SettingsTabProps {
  preferences: TraderPreferences
  health: HealthResponse | null
  onChangeLanguage: (lang: LanguageCode) => void
  onChangeNotional: (notional: NotionalUsd) => void
  onTogglePin: (narrativeId: NarrativeId) => void
  onToggleToken: (narrativeId: NarrativeId, symbol: string) => void
}

export function SettingsTab({
  preferences,
  health,
  onChangeLanguage,
  onChangeNotional,
  onTogglePin,
  onToggleToken,
}: SettingsTabProps) {
  const pinnedCount = preferences.pinnedNarrativeIds.length

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-neutral-950">Settings</h2>
        <p className="text-xs text-neutral-500">
          Customize your Even G2 Narrative rotation, tokens, language, and quick-order size
        </p>
      </div>

      {/* Language & Default Notional */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe2 className="h-4 w-4 text-neutral-700" />
            <span>Language & Quick-Order Default</span>
          </CardTitle>
          <CardDescription>
            Persisted to Even G2 local storage and synced immediately to the live lens HUD.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div>
            <div className="mb-2 text-xs font-medium text-neutral-700">Display & Sentiment Language</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { code: 'en', label: 'English', sub: 'Global HUD & Drivers' },
                  { code: 'id', label: 'Bahasa Indonesia', sub: 'HUD & Driver Indonesia' },
                ] as const
              ).map(option => {
                const active = preferences.language === option.code
                return (
                  <button
                    key={option.code}
                    type="button"
                    onClick={() => onChangeLanguage(option.code)}
                    className={cn(
                      'rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer',
                      active
                        ? 'border-neutral-950 bg-neutral-950 text-white'
                        : 'border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50',
                    )}
                  >
                    <div className="text-sm font-semibold">{option.label}</div>
                    <div className={cn('text-[11px]', active ? 'text-neutral-300' : 'text-neutral-500')}>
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
                      'rounded-full border py-2.5 text-sm font-semibold tabular-nums transition cursor-pointer',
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

      {/* Pinned Narratives & Per-Token G2 Visibility */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <SlidersHorizontal className="h-4 w-4 text-neutral-700" />
              <span>Pinned Narratives & G2 Tokens</span>
            </CardTitle>
            <Badge variant="secondary" className="tabular-nums">
              {pinnedCount} / {MAX_PINNED_NARRATIVES} Pinned
            </Badge>
          </div>
          <CardDescription>
            Pin between {MIN_PINNED_NARRATIVES} and {MAX_PINNED_NARRATIVES} Narratives for G2 swipe rotation. Toggle which symbols render on the lens.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {NARRATIVE_CATALOG.map(narrative => {
            const isPinned = preferences.pinnedNarrativeIds.includes(narrative.id)
            const enabledTokens = preferences.enabledTokensByNarrative[narrative.id] ?? []
            const switchDisabled = isPinned
              ? pinnedCount <= MIN_PINNED_NARRATIVES
              : pinnedCount >= MAX_PINNED_NARRATIVES

            return (
              <div
                key={narrative.id}
                className="rounded-xl border border-neutral-200/80 bg-neutral-50/60 p-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-neutral-950">{narrative.name}</div>
                    <div className="text-[11px] text-neutral-500">
                      {enabledTokens.length}/{narrative.symbols.length} symbols visible on G2
                    </div>
                  </div>
                  <Switch
                    checked={isPinned}
                    disabled={switchDisabled}
                    aria-label={`Pin ${narrative.name}`}
                    onCheckedChange={() => onTogglePin(narrative.id)}
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {narrative.symbols.map(symbol => {
                    const active = enabledTokens.includes(symbol)
                    const onlyOne = active && enabledTokens.length <= 1
                    return (
                      <button
                        key={symbol}
                        type="button"
                        disabled={onlyOne}
                        onClick={() => onToggleToken(narrative.id, symbol)}
                        className={cn(
                          'rounded-full border px-2.5 py-1 text-xs font-medium transition cursor-pointer disabled:cursor-default',
                          active
                            ? 'border-neutral-900 bg-neutral-900 text-white'
                            : 'border-neutral-200 bg-white text-neutral-500 hover:border-neutral-300 hover:text-neutral-900',
                        )}
                      >
                        {symbol}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Live System Health */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Server className="h-4 w-4 text-neutral-700" />
            <span>Live Backend Status</span>
          </CardTitle>
          <CardDescription>
            Direct telemetry from <code className="font-mono text-[11px]">GET /health</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs">
          <StatusRow
            label="OKX V5 Public SWAP Feed"
            ok={health?.okxPublicReachable ?? false}
            detail={health?.okxPublicReachable ? 'Reachable' : 'Unreachable / Checking'}
          />
          <StatusRow
            label="Groq LLM Sentiment (Llama 3.3)"
            ok={health?.groqConfigured ?? false}
            detail={health?.groqConfigured ? 'Configured' : 'Using deterministic live formula'}
          />
          <StatusRow
            label="OKX V5 Demo Credentials"
            ok={health?.okxDemoConfigured ?? false}
            detail={health?.okxDemoConfigured ? 'Configured (x-simulated-trading: 1)' : 'Not configured'}
          />
          <div className="flex items-center justify-between pt-1 text-neutral-500">
            <span>RSS News Cache ({health?.rssHealthyFeeds ?? 0}/{health?.rssFeedCount ?? 4} feeds)</span>
            <span className="font-mono tabular-nums text-neutral-800">
              {health?.rssCacheTimestamp ? formatRelativeTime(health.rssCacheTimestamp) : 'Pending first radar pull'}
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
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        ) : (
          <XCircle className="h-4 w-4 text-neutral-400" />
        )}
        <span>{label}</span>
      </div>
      <span className="text-[11px] text-neutral-500">{detail}</span>
    </div>
  )
}
