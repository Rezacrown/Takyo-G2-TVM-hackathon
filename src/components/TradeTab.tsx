import { Bell, CandlestickChart, ShieldCheck } from 'lucide-react'
import type { HealthResponse } from '../shared/types.ts'
import { Badge } from './ui/badge.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card.tsx'

export interface TradeTabProps {
  health: HealthResponse | null
}

export function TradeTab({ health }: TradeTabProps) {
  const configured = health?.okxDemoConfigured ?? false

  return (
    <div className="space-y-3.5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-neutral-950">Trade</h2>
        <p className="text-xs text-neutral-500">
          Trading Session · OKX V5 Demo positions, equity, and armed Price Alerts
        </p>
      </div>

      {/* Open Positions & Demo Account Card */}
      <Card>
        <CardHeader className="p-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <CandlestickChart className="h-4 w-4 text-neutral-700" />
              <span>Open Positions</span>
            </CardTitle>
            <Badge variant={configured ? 'bull' : 'secondary'}>
              {configured ? 'OKX Demo Ready' : 'Keys Not Set'}
            </Badge>
          </div>
          <CardDescription>
            Every private OKX request enforces{' '}
            <code className="font-mono text-[11px]">x-simulated-trading: 1</code> and the on-glasses
            Confirm Gate.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-0">
          <div className="rounded-xl border border-neutral-200/80 bg-neutral-50 p-3.5 text-xs leading-relaxed text-neutral-600">
            {configured ? (
              <p>
                OKX V5 Demo credentials are configured on the backend server. Live Trading Session
                equity, open SWAP positions, and 1-Tap Confirm Gate risk actions (Close 50%, Close
                All, Add Margin) will stream here.
              </p>
            ) : (
              <p>
                Set <code className="font-mono text-neutral-900">OKX_DEMO_API_KEY</code>,{' '}
                <code className="font-mono text-neutral-900">OKX_DEMO_SECRET_KEY</code>, and{' '}
                <code className="font-mono text-neutral-900">OKX_DEMO_PASSPHRASE</code> on the
                backend server to view live OKX V5 Demo positions and balances. Takyo never fabricates
                synthetic fills or fake balances.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-neutral-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Demo-only safety · Zero mainnet custody · Zero mock fills</span>
          </div>
        </CardContent>
      </Card>

      {/* Price Alerts Section */}
      <Card>
        <CardHeader className="p-4 pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Bell className="h-4 w-4 text-neutral-700" />
            <span>Price Alerts</span>
          </CardTitle>
          <CardDescription>
            Armed alerts trigger an immediate interrupt banner on Even G2 while Takyo is open.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-2">
          <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/70 px-3.5 py-5 text-center text-xs text-neutral-500">
            No armed Price Alerts yet.
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
