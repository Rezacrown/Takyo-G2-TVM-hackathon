import { Activity, ShieldCheck } from 'lucide-react'
import type { HealthResponse } from '../shared/types.ts'
import { Badge } from './ui/badge.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card.tsx'

export interface SessionTabProps {
  health: HealthResponse | null
}

export function SessionTab({ health }: SessionTabProps) {
  const configured = health?.okxDemoConfigured ?? false

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-neutral-950">Trading Session</h2>
        <p className="text-xs text-neutral-500">
          OKX V5 Demo account equity, open positions, and armed Price Alerts
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-neutral-700" />
              <span>OKX V5 Demo Account</span>
            </CardTitle>
            <Badge variant={configured ? 'bull' : 'secondary'}>
              {configured ? 'Demo Keys Configured' : 'Keys Not Set'}
            </Badge>
          </div>
          <CardDescription>
            Every private OKX call enforces <code className="font-mono text-[11px]">x-simulated-trading: 1</code> and the on-glasses Confirm Gate.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-xl border border-neutral-200/80 bg-neutral-50 p-4 text-xs leading-relaxed text-neutral-600">
            {configured ? (
              <p>
                OKX V5 Demo credentials are configured on the backend server. Live Trading Session balance sync, open positions, and 1-Tap Confirm Gate writes will appear here once session streaming is enabled.
              </p>
            ) : (
              <p>
                Set <code className="font-mono text-neutral-900">OKX_DEMO_API_KEY</code>,{' '}
                <code className="font-mono text-neutral-900">OKX_DEMO_SECRET_KEY</code>, and{' '}
                <code className="font-mono text-neutral-900">OKX_DEMO_PASSPHRASE</code> on the backend server to enable live OKX V5 Demo balances and positions. Takyo never fabricates synthetic fills or fake balances.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Demo-only safety · Zero mainnet custody · Zero mock balances</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
