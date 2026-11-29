import { Plus } from 'lucide-react'
import { buildPositionActionProposal, DEFAULT_ADD_MARGIN_USD } from '../../g2/state-machine.ts'
import { formatSignedPercent, formatUsdPrice } from '../../lib/format.ts'
import { cn } from '../../lib/utils.ts'
import type { DemoPosition, TradeProposal } from '../../shared/types.ts'
import { Badge } from '../ui/badge.tsx'
import { Button } from '../ui/button.tsx'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card.tsx'

export interface PositionListCardProps {
  configured: boolean
  positions: DemoPosition[]
  onProposeTrade: (proposal: TradeProposal) => void
}

export function PositionListCard({
  configured,
  positions,
  onProposeTrade,
}: PositionListCardProps) {
  const proposeClose = (pos: DemoPosition, closePct: 50 | 100) => {
    onProposeTrade(buildPositionActionProposal(pos, closePct === 100 ? 1 : 0))
  }

  const proposeAddMargin = (pos: DemoPosition) => {
    onProposeTrade(buildPositionActionProposal(pos, 2))
  }

  return (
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
                      {pos.liquidationPrice ? ` · Liq ${formatUsdPrice(pos.liquidationPrice)}` : ''}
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
  )
}
