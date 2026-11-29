import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CandlestickChart,
  Check,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import {
  buildOpenOrderProposal,
  buildPositionActionProposal,
  DEFAULT_ADD_MARGIN_USD,
  DEFAULT_STOP_LOSS_PCT,
} from '../g2/state-machine.ts'
import { formatSignedPercent, formatUsdPrice } from '../lib/format.ts'
import { cn } from '../lib/utils.ts'
import { ALL_CATALOG_SYMBOLS } from '../shared/catalog.ts'
import type {
  CreateAlertRequest,
  DemoPosition,
  NarrativeSnapshot,
  PriceAlert,
  PriceAlertCondition,
  SessionResponse,
  TokenQuote,
  TradeProposal,
  TraderPreferences,
} from '../shared/types.ts'
import { Badge } from './ui/badge.tsx'
import { Button } from './ui/button.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card.tsx'

export interface TradeTabProps {
  session: SessionResponse | null
  alerts: PriceAlert[]
  loading: boolean
  preferences: TraderPreferences
  activeNarrative: NarrativeSnapshot | null
  leadToken: TokenQuote | null
  onRefresh: () => void
  onProposeTrade: (proposal: TradeProposal) => void
  onCreateAlert: (req: CreateAlertRequest) => Promise<void>
  onAckAlert: (id: string) => void
  onDeleteAlert: (id: string) => void
}

export function TradeTab({
  session,
  alerts,
  loading,
  preferences,
  activeNarrative,
  leadToken,
  onRefresh,
  onProposeTrade,
  onCreateAlert,
  onAckAlert,
  onDeleteAlert,
}: TradeTabProps) {
  const [alertSymbol, setAlertSymbol] = useState(leadToken?.symbol ?? 'SOL')
  const [alertCondition, setAlertCondition] = useState<PriceAlertCondition>('move_pct')
  const [alertValue, setAlertValue] = useState('3')
  const [armingAlert, setArmingAlert] = useState(false)

  const configured = Boolean(session?.configured)
  const account = session?.account ?? null
  const positions = session?.positions ?? []

  const proposeOpen = (token: TokenQuote, side: 'long' | 'short') => {
    onProposeTrade(buildOpenOrderProposal(token, side, preferences.defaultNotionalUsd))
  }

  const proposeClose = (pos: DemoPosition, closePct: 50 | 100) => {
    onProposeTrade(buildPositionActionProposal(pos, closePct === 100 ? 1 : 0))
  }

  const proposeAddMargin = (pos: DemoPosition) => {
    onProposeTrade(buildPositionActionProposal(pos, 2))
  }

  const handleArmAlert = async (event: FormEvent) => {
    event.preventDefault()
    const num = Number.parseFloat(alertValue)
    if (!Number.isFinite(num) || num <= 0) return
    setArmingAlert(true)
    try {
      await onCreateAlert({
        symbol: alertSymbol,
        condition: alertCondition,
        targetPrice: alertCondition === 'move_pct' ? undefined : num,
        movePct: alertCondition === 'move_pct' ? num : undefined,
      })
    } finally {
      setArmingAlert(false)
    }
  }

  return (
    <div className="space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-neutral-950">Trade</h2>
          <p className="text-xs text-neutral-500">
            Trading Session · OKX V5 Demo positions & Confirm Gate writes
          </p>
        </div>

        <Button
          variant="secondary"
          size="icon"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh OKX Demo session"
          className="h-8 w-8 shrink-0"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
        </Button>
      </div>

      {/* Account Equity Summary or Honest Status Banner */}
      {configured && account ? (
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500">Demo Account Equity</span>
            <Badge variant="bull">OKX V5 Demo</Badge>
          </div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-neutral-950 tabular-nums">
            ${account.totalEquityUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-neutral-100 pt-3 text-xs tabular-nums">
            <div>
              <div className="text-[11px] text-neutral-500">Available USDT</div>
              <div className="font-semibold text-neutral-900">
                ${account.availableUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-neutral-500">Unrealized PnL</div>
              <div
                className={cn(
                  'font-semibold',
                  account.unrealizedPnlUsd >= 0 ? 'text-emerald-600' : 'text-red-600',
                )}
              >
                {account.unrealizedPnlUsd >= 0 ? '+' : '-'}$
                {Math.abs(account.unrealizedPnlUsd).toFixed(2)}
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <Card>
          <CardHeader className="p-4 pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <CandlestickChart className="h-4 w-4 text-neutral-700" />
                <span>OKX V5 Demo Account</span>
              </CardTitle>
              <Badge variant={configured && session?.error ? 'bear' : 'secondary'}>
                {configured && session?.error ? 'OKX API Error' : 'Keys Not Set'}
              </Badge>
            </div>
            <CardDescription>
              Every private OKX request enforces{' '}
              <code className="font-mono text-[11px]">x-simulated-trading: 1</code> and the
              on-glasses Confirm Gate.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0">
            <div className="rounded-xl border border-neutral-200/80 bg-neutral-50 p-3.5 text-xs leading-relaxed text-neutral-600">
              {session?.error ? (
                <div className="flex items-start gap-2 text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{session.error}</span>
                </div>
              ) : (
                <p>
                  {session?.reason ??
                    'Configure OKX_DEMO_API_KEY, OKX_DEMO_SECRET_KEY, and OKX_DEMO_PASSPHRASE env vars on the backend server for live OKX V5 Demo trading. Takyo never fabricates synthetic fills or fake balances.'}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-neutral-500">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Demo-only safety · Zero mainnet custody · Zero mock fills</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 1-Tap Quick Demo Order -> Confirm Gate */}
      {leadToken && (
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-neutral-950">
                Quick Demo Order · {leadToken.symbol}
              </div>
              <div className="text-[11px] text-neutral-500">
                {activeNarrative?.name ?? 'Active Narrative'} · Live {formatUsdPrice(leadToken.price)} ·
                Auto SL {DEFAULT_STOP_LOSS_PCT}%
              </div>
            </div>
            <Badge variant="outline" className="tabular-nums">
              ${preferences.defaultNotionalUsd}
            </Badge>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              variant="emerald"
              size="sm"
              onClick={() => proposeOpen(leadToken, 'long')}
              className="h-9 rounded-full"
            >
              <ArrowUpRight className="h-4 w-4" />
              <span>Long ${preferences.defaultNotionalUsd}</span>
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={() => proposeOpen(leadToken, 'short')}
              className="h-9 rounded-full"
            >
              <ArrowDownRight className="h-4 w-4" />
              <span>Short ${preferences.defaultNotionalUsd}</span>
            </Button>
          </div>
          <p className="mt-2 text-center text-[10.5px] text-neutral-500">
            Routes to the mandatory G2 Confirm Gate before calling OKX V5 Demo.
          </p>
        </Card>
      )}

      {/* Live Open Positions */}
      <Card>
        <CardHeader className="p-4 pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm">Open Positions ({positions.length})</CardTitle>
            <span className="text-[11px] text-neutral-500">Isolated USDT-SWAP</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5 p-4 pt-2">
          {positions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/70 px-3.5 py-6 text-center text-xs text-neutral-500">
              {configured
                ? 'No open OKX V5 Demo SWAP positions right now.'
                : 'Connect OKX_DEMO_* keys on the backend to inspect live open positions.'}
            </div>
          ) : (
            positions.map(pos => {
              const isProfit = pos.unrealizedPnlUsd >= 0
              return (
                <div
                  key={`${pos.instId}-${pos.posSide}`}
                  className="rounded-xl border border-neutral-200/80 bg-neutral-50/60 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-neutral-950">{pos.symbol}</span>
                        <Badge
                          variant={pos.side === 'long' ? 'bull' : 'bear'}
                          className="px-2 py-0 text-[10px]"
                        >
                          {pos.side.toUpperCase()} {pos.leverage}x
                        </Badge>
                        <Badge variant="outline" className="px-1.5 py-0 text-[9.5px]">
                          {pos.mgnMode}
                        </Badge>
                      </div>
                      <div className="mt-1 text-[11px] text-neutral-500 tabular-nums">
                        Entry {formatUsdPrice(pos.entryPrice)} · Mark {formatUsdPrice(pos.markPrice)}
                        {pos.liquidationPrice
                          ? ` · Liq ${formatUsdPrice(pos.liquidationPrice)}`
                          : ''}
                      </div>
                    </div>

                    <div className="text-right tabular-nums">
                      <div
                        className={cn(
                          'text-sm font-bold',
                          isProfit ? 'text-emerald-600' : 'text-red-600',
                        )}
                      >
                        {isProfit ? '+' : '-'}${Math.abs(pos.unrealizedPnlUsd).toFixed(2)}
                      </div>
                      <div
                        className={cn(
                          'text-[10.5px] font-medium',
                          isProfit ? 'text-emerald-600' : 'text-red-600',
                        )}
                      >
                        {formatSignedPercent(pos.unrealizedPnlPct)}
                      </div>
                    </div>
                  </div>

                  {/* Risk Action Buttons -> ALL route through Confirm Gate */}
                  <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => proposeClose(pos, 50)}
                      className="h-8 px-2 text-[11px]"
                    >
                      Close 50%
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => proposeClose(pos, 100)}
                      className="h-8 px-2 text-[11px]"
                    >
                      Close All
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pos.mgnMode !== 'isolated'}
                      onClick={() => proposeAddMargin(pos)}
                      className="h-8 px-2 text-[11px]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>${DEFAULT_ADD_MARGIN_USD}</span>
                    </Button>
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      {/* Live Price Alerts Manager (works with zero exchange keys) */}
      <Card>
        <CardHeader className="p-4 pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Bell className="h-4 w-4 text-neutral-700" />
              <span>Price Alerts ({alerts.length})</span>
            </CardTitle>
            <Badge variant="outline" className="text-[10px]">
              Live OKX Feed
            </Badge>
          </div>
          <CardDescription>
            Armed alerts trigger an immediate interrupt banner on Even G2 while Takyo is open.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-2">
          <form onSubmit={e => void handleArmAlert(e)} className="grid grid-cols-12 gap-1.5">
            <select
              value={alertSymbol}
              onChange={e => setAlertSymbol(e.target.value)}
              aria-label="Alert symbol"
              className="col-span-4 h-9 rounded-xl border border-neutral-200 bg-white px-2 text-xs font-semibold text-neutral-900"
            >
              {ALL_CATALOG_SYMBOLS.map(sym => (
                <option key={sym} value={sym}>
                  {sym}
                </option>
              ))}
            </select>

            <select
              value={alertCondition}
              onChange={e => {
                const nextCond = e.target.value as PriceAlertCondition
                setAlertCondition(nextCond)
                if (nextCond === 'move_pct') setAlertValue('3')
              }}
              aria-label="Alert condition"
              className="col-span-3 h-9 rounded-xl border border-neutral-200 bg-white px-1.5 text-xs font-medium text-neutral-800"
            >
              <option value="move_pct">±%</option>
              <option value="above">&gt; Price</option>
              <option value="below">&lt; Price</option>
            </select>

            <input
              type="number"
              step="any"
              min="0.0001"
              value={alertValue}
              onChange={e => setAlertValue(e.target.value)}
              aria-label="Alert target value"
              placeholder={alertCondition === 'move_pct' ? '3' : '100'}
              className="col-span-3 h-9 rounded-xl border border-neutral-200 bg-white px-2 text-xs font-semibold tabular-nums text-neutral-950"
            />

            <Button
              type="submit"
              size="sm"
              disabled={armingAlert}
              className="col-span-2 h-9 rounded-xl px-2 text-xs"
            >
              Arm
            </Button>
          </form>

          {alerts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/70 px-3.5 py-5 text-center text-xs text-neutral-500">
              No armed Price Alerts yet. Arm an alert above or via G2 Quick Actions / Voice.
            </div>
          ) : (
            <div className="space-y-2">
              {alerts.map(alert => {
                const isTriggered = alert.status === 'triggered'
                const targetSummary =
                  alert.condition === 'above' && alert.upperTargetPrice !== null
                    ? `> ${formatUsdPrice(alert.upperTargetPrice)}`
                    : alert.condition === 'below' && alert.lowerTargetPrice !== null
                      ? `< ${formatUsdPrice(alert.lowerTargetPrice)}`
                      : `±${alert.movePct}% (${formatUsdPrice(alert.lowerTargetPrice ?? 0)}–${formatUsdPrice(alert.upperTargetPrice ?? 0)})`

                return (
                  <div
                    key={alert.id}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs',
                      isTriggered
                        ? 'border-emerald-300 bg-emerald-50/80'
                        : 'border-neutral-200/80 bg-neutral-50/60',
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-neutral-950">{alert.symbol}</span>
                        <Badge
                          variant={
                            isTriggered
                              ? 'bull'
                              : alert.status === 'acknowledged'
                                ? 'secondary'
                                : 'outline'
                          }
                          className="px-1.5 py-0 text-[9.5px]"
                        >
                          {alert.status}
                        </Badge>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-neutral-600 tabular-nums">
                        {targetSummary}
                        {alert.distancePct !== null && alert.status === 'armed'
                          ? ` · ${Math.abs(alert.distancePct).toFixed(2)}% away`
                          : ''}
                        {alert.triggeredPrice !== null
                          ? ` · Hit ${formatUsdPrice(alert.triggeredPrice)}`
                          : ''}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {isTriggered && (
                        <button
                          type="button"
                          onClick={() => onAckAlert(alert.id)}
                          aria-label={`Acknowledge ${alert.symbol} alert`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteAlert(alert.id)}
                        aria-label={`Delete ${alert.symbol} alert`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-500 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
