import { AlertCircle, ArrowDownLeft, ArrowUpRight, Clock3, RefreshCw } from 'lucide-react'
import { formatRelativeTime, formatUsdPrice } from '../lib/format.ts'
import { cn } from '../lib/utils.ts'
import type { HistoryResponse } from '../shared/types.ts'
import { Badge } from './ui/badge.tsx'
import { Button } from './ui/button.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card.tsx'

export interface HistoryTabProps {
  history: HistoryResponse | null
  loading: boolean
  onRefresh: () => void
}

export function HistoryTab({ history, loading, onRefresh }: HistoryTabProps) {
  const configured = Boolean(history?.configured)
  const orders = history?.orders ?? []

  return (
    <div className="space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-neutral-950">History</h2>
          <p className="text-xs text-neutral-500">
            Order History · Live filled & canceled orders from OKX V5 Demo
          </p>
        </div>

        <Button
          variant="secondary"
          size="icon"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh OKX Demo order history"
          className="h-8 w-8 shrink-0"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
        </Button>
      </div>

      {!configured ? (
        <Card>
          <CardHeader className="p-4 pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Clock3 className="h-4 w-4 text-neutral-700" />
                <span>Order History</span>
              </CardTitle>
              <Badge variant="secondary">Keys Not Set</Badge>
            </div>
            <CardDescription>
              Zero local paper ledger — every entry is queried directly from OKX V5 Demo.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/70 px-4 py-7 text-center">
              <p className="text-sm font-medium text-neutral-900">OKX Demo keys not configured</p>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                {history?.reason ??
                  'Configure OKX_DEMO_* keys in server .env to query real OKX V5 Demo Order History.'}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : history?.error ? (
        <Card className="border-red-200 bg-red-50/70 p-4">
          <div className="flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <div className="font-semibold">OKX V5 Demo Order History error</div>
              <p className="mt-0.5 text-red-700">{history.error}</p>
            </div>
          </div>
        </Card>
      ) : orders.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="text-sm font-semibold text-neutral-900">No recent OKX Demo orders yet</p>
          <p className="mt-1 text-xs text-neutral-500">
            Execute a confirmed trade via G2 Quick Actions or the Trade tab to see live OKX fills
            appear here.
          </p>
        </Card>
      ) : (
        /* Activity-style order cards modeled directly after docs/design/webview-reference.png */
        <div className="space-y-2.5">
          {orders.map(order => {
            const isBuy = order.side === 'buy'
            const hasPnl = order.pnlUsd !== null && order.pnlUsd !== 0
            const pnlPositive = (order.pnlUsd ?? 0) >= 0

            return (
              <Card key={order.ordId} className="p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                        isBuy
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-neutral-100 text-neutral-800',
                      )}
                    >
                      {isBuy ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4" />
                      )}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-neutral-950">
                          {isBuy ? 'Buy' : 'Sell'} {order.symbol}
                        </span>
                        <Badge
                          variant={order.state === 'filled' ? 'bull' : 'secondary'}
                          className="px-1.5 py-0 text-[9.5px]"
                        >
                          {order.state}
                        </Badge>
                        {order.reduceOnly && (
                          <Badge variant="outline" className="px-1.5 py-0 text-[9.5px]">
                            reduce
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-neutral-500">
                        #{order.ordId} · {formatRelativeTime(order.updatedAt)}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    <div
                      className={cn(
                        'text-sm font-semibold',
                        hasPnl
                          ? pnlPositive
                            ? 'text-emerald-600'
                            : 'text-red-600'
                          : 'text-neutral-950',
                      )}
                    >
                      {hasPnl
                        ? `${pnlPositive ? '+' : '-'}$${Math.abs(order.pnlUsd!).toFixed(2)}`
                        : order.fillPrice
                          ? formatUsdPrice(order.fillPrice)
                          : '--'}
                    </div>
                    <div className="text-[11px] text-neutral-500">
                      {order.sizeContracts} ct
                      {hasPnl && order.fillPrice ? ` · ${formatUsdPrice(order.fillPrice)}` : ''}
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
