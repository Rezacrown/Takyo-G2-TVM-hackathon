import { CheckCircle2, Server, XCircle } from 'lucide-react'
import { formatRelativeTime } from '../../lib/format.ts'
import type { HealthResponse } from '../../shared/types.ts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card.tsx'

export function SystemStatusCard({ health }: { health: HealthResponse | null }) {
  return (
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
          label="OKX V5 Demo SWAP Feed"
          ok={health?.okxPublicReachable ?? false}
          detail={health?.okxPublicReachable ? 'Reachable' : 'Checking'}
        />
        <StatusRow
          label="Groq AI & Whisper"
          ok={health?.groqConfigured ?? false}
          detail={health?.groqConfigured ? 'Qwen 3.8 + Whisper' : 'Live formula'}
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
