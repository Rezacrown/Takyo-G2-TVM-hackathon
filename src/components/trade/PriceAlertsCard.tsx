import { Bell, Check, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { formatUsdPrice } from '../../lib/format.ts'
import { cn } from '../../lib/utils.ts'
import { ALL_CATALOG_SYMBOLS } from '../../shared/catalog.ts'
import type {
  CreateAlertRequest,
  PriceAlert,
  PriceAlertCondition,
} from '../../shared/types.ts'
import { Badge } from '../ui/badge.tsx'
import { Button } from '../ui/button.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card.tsx'

export interface PriceAlertsCardProps {
  alerts: PriceAlert[]
  defaultSymbol?: string
  onCreateAlert: (req: CreateAlertRequest) => Promise<void>
  onAckAlert: (id: string) => void
  onDeleteAlert: (id: string) => void
}

export function PriceAlertsCard({
  alerts,
  defaultSymbol,
  onCreateAlert,
  onAckAlert,
  onDeleteAlert,
}: PriceAlertsCardProps) {
  const [alertSymbol, setAlertSymbol] = useState(defaultSymbol ?? 'SOL')
  const [alertCondition, setAlertCondition] = useState<PriceAlertCondition>('move_pct')
  const [alertValue, setAlertValue] = useState('3')
  const [armingAlert, setArmingAlert] = useState(false)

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
  )
}
