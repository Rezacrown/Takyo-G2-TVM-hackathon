import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Globe2,
  Server,
  XCircle,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { formatRelativeTime } from '../lib/format.ts'
import { cn } from '../lib/utils.ts'
import {
  MAX_NOTIONAL_USD,
  MAX_PINNED_NARRATIVES,
  MIN_NOTIONAL_USD,
  PRESET_NOTIONALS,
} from '../shared/catalog.ts'
import type {
  HealthResponse,
  LanguageCode,
  TraderPreferences,
} from '../shared/types.ts'
import { Button } from './ui/button.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card.tsx'
import { Separator } from './ui/separator.tsx'

const LANGUAGE_OPTIONS: readonly { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'id', label: 'Bahasa Indonesia' },
] as const

export interface SettingsTabProps {
  preferences: TraderPreferences
  health: HealthResponse | null
  onChangeLanguage: (lang: LanguageCode) => void
  onChangeNotional: (notionalUsd: number) => void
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
  const maxOrderUsd = health?.maxOrderUsd ?? MAX_NOTIONAL_USD
  const isPreset = (PRESET_NOTIONALS as readonly number[]).includes(preferences.defaultNotionalUsd)

  const [customMode, setCustomMode] = useState(!isPreset)
  const [customInput, setCustomInput] = useState(String(preferences.defaultNotionalUsd))
  const [customError, setCustomError] = useState<string | null>(null)

  useEffect(() => {
    const matchesPreset = (PRESET_NOTIONALS as readonly number[]).includes(
      preferences.defaultNotionalUsd,
    )
    if (!matchesPreset) {
      setCustomMode(true)
    }
    setCustomInput(String(preferences.defaultNotionalUsd))
  }, [preferences.defaultNotionalUsd])

  const handleSelectPreset = (amount: number) => {
    setCustomMode(false)
    setCustomError(null)
    onChangeNotional(amount)
  }

  const handleApplyCustom = (event: FormEvent) => {
    event.preventDefault()
    const parsed = Number.parseFloat(customInput)
    if (!Number.isFinite(parsed) || parsed < MIN_NOTIONAL_USD || parsed > maxOrderUsd) {
      setCustomError(`Enter a USD amount between $${MIN_NOTIONAL_USD} and $${maxOrderUsd.toLocaleString('en-US')}.`)
      return
    }
    const rounded = Math.round(parsed)
    setCustomError(null)
    onChangeNotional(rounded)
  }

  return (
    <div className="space-y-3.5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-neutral-950">Settings</h2>
        <p className="text-xs text-neutral-500">
          Language, default quick-order notional (USD), and live backend health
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

      {/* Language Selector & Default Quick-Order Notional (Preset + Custom USD) */}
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
          {/* Language Select Dropdown */}
          <div>
            <label
              htmlFor="takyo-language-select"
              className="mb-1.5 block text-xs font-medium text-neutral-700"
            >
              Display & Sentiment Language
            </label>
            <div className="relative">
              <select
                id="takyo-language-select"
                value={preferences.language}
                onChange={e => onChangeLanguage(e.target.value === 'id' ? 'id' : 'en')}
                className="h-10 w-full appearance-none rounded-xl border border-neutral-200 bg-white pl-3.5 pr-9 text-sm font-medium text-neutral-950 shadow-2xs transition focus:border-neutral-950 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 cursor-pointer"
              >
                {LANGUAGE_OPTIONS.map(option => (
                  <option key={option.code} value={option.code}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
              />
            </div>
          </div>

          <Separator />

          {/* Default Quick-Order Notional (Preset + Custom USD) */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-neutral-700">
                Default Quick-Order Notional (USD)
              </span>
              <span className="font-mono text-xs font-semibold text-neutral-900 tabular-nums">
                Active: ${preferences.defaultNotionalUsd.toLocaleString('en-US')}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {PRESET_NOTIONALS.map(amount => {
                const active = !customMode && preferences.defaultNotionalUsd === amount
                return (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => handleSelectPreset(amount)}
                    className={cn(
                      'rounded-full border py-2 text-xs font-semibold tabular-nums transition cursor-pointer',
                      active
                        ? 'border-neutral-950 bg-neutral-950 text-white'
                        : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50',
                    )}
                  >
                    ${amount}
                  </button>
                )
              })}
              <button
                type="button"
                onClick={() => {
                  setCustomMode(true)
                  setCustomError(null)
                }}
                className={cn(
                  'rounded-full border py-2 text-xs font-semibold transition cursor-pointer',
                  customMode
                    ? 'border-neutral-950 bg-neutral-950 text-white'
                    : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50',
                )}
              >
                Custom
              </button>
            </div>

            {customMode && (
              <form onSubmit={handleApplyCustom} className="mt-2.5 space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-neutral-500">
                      $
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={MIN_NOTIONAL_USD}
                      max={maxOrderUsd}
                      step={1}
                      value={customInput}
                      onChange={e => {
                        setCustomInput(e.target.value)
                        if (customError) setCustomError(null)
                      }}
                      aria-label="Custom quick-order notional in USD"
                      placeholder="e.g. 350"
                      className="h-10 w-full rounded-xl border border-neutral-200 bg-white pl-7 pr-12 text-sm font-semibold text-neutral-950 tabular-nums shadow-2xs focus:border-neutral-950 focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-neutral-400">
                      USD
                    </span>
                  </div>
                  <Button type="submit" size="sm" className="h-10 rounded-xl px-4">
                    Apply
                  </Button>
                </div>

                {customError ? (
                  <p className="text-[11px] font-medium text-red-600">{customError}</p>
                ) : (
                  <p className="text-[11px] text-neutral-500">
                    Range: ${MIN_NOTIONAL_USD} – ${maxOrderUsd.toLocaleString('en-US')} USD (server
                    safety cap)
                  </p>
                )}
              </form>
            )}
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
