import { Clock3 } from 'lucide-react'
import type { HealthResponse } from '../shared/types.ts'
import { Badge } from './ui/badge.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card.tsx'

export interface HistoryTabProps {
  health: HealthResponse | null
}

export function HistoryTab({ health }: HistoryTabProps) {
  const configured = health?.okxDemoConfigured ?? false

  return (
    <div className="space-y-3.5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-neutral-950">History</h2>
        <p className="text-xs text-neutral-500">
          Order History · Live filled and canceled orders from OKX V5 Demo
        </p>
      </div>

      <Card>
        <CardHeader className="p-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Clock3 className="h-4 w-4 text-neutral-700" />
              <span>Exchange Order Ledger</span>
            </CardTitle>
            <Badge variant={configured ? 'bull' : 'secondary'}>
              {configured ? 'OKX Demo Ready' : 'Keys Not Set'}
            </Badge>
          </div>
          <CardDescription>
            Zero local paper ledger — every entry is queried directly from OKX V5 Demo.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/70 px-4 py-7 text-center">
            <p className="text-sm font-medium text-neutral-900">No demo orders synced yet</p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500">
              {configured
                ? 'Filled and canceled orders from your OKX V5 Demo account will appear here automatically once live order sync is enabled.'
                : 'Configure OKX_DEMO_* keys in server .env to query real OKX V5 Demo Order History.'}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
