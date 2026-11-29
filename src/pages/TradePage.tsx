import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CandlestickChart,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { PositionListCard } from '../components/trade/PositionListCard.tsx'
import { PriceAlertsCard } from '../components/trade/PriceAlertsCard.tsx'
import { Badge } from '../components/ui/badge.tsx'
import { Button } from '../components/ui/button.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card.tsx'
import { buildOpenOrderProposal, DEFAULT_STOP_LOSS_PCT } from '../g2/state-machine.ts'
import { formatUsdPrice } from '../lib/format.ts'
import { cn } from '../lib/utils.ts'
import type {
  CreateAlertRequest,
  NarrativeSnapshot,
  PriceAlert,
  SessionResponse,
  TokenQuote,
  TradeProposal,
  TraderPreferences,
} from '../shared/types.ts'

export interface TradePageProps {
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

export function TradePage({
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
}: TradePageProps) {
  const configured = Boolean(session?.configured)
  const account = session?.account ?? null
  const positions = session?.positions ?? []

  const proposeOpen = (token: TokenQuote, side: 'long' | 'short') => {
    onProposeTrade(buildOpenOrderProposal(token, side, preferences.defaultNotionalUsd))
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

      <PositionListCard
        configured={configured}
        positions={positions}
        onProposeTrade={onProposeTrade}
      />

      <PriceAlertsCard
        alerts={alerts}
        defaultSymbol={leadToken?.symbol}
        onCreateAlert={onCreateAlert}
        onAckAlert={onAckAlert}
        onDeleteAlert={onDeleteAlert}
      />
    </div>
  )
}
