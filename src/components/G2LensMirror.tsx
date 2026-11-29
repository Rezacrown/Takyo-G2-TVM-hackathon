import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Glasses,
  LogOut,
  MousePointerClick,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { G2ConnectionStatus } from '../g2/bridge-controller.ts'
import type { HudGesture } from '../g2/events.ts'
import type { ConfirmStatus, HudScreen } from '../g2/state-machine.ts'
import { cn } from '../lib/utils.ts'

const SCREEN_LABELS: Record<HudScreen, string> = {
  'narrative-radar': 'Narrative Radar',
  'quick-actions': 'Quick Actions',
  'confirm-gate': 'Confirm Gate · Demo Only',
  'trading-session': 'Trading Session',
  'voice-capture': 'Voice Intent · G2 Mic',
  'alert-interrupt': 'Price Alert Triggered',
}

export interface G2LensMirrorProps {
  hudText: string
  screen: HudScreen
  confirmStatus: ConfirmStatus
  connectionStatus: G2ConnectionStatus
  connectionDetail: string
  lastGesture: string
  pinnedCount: number
  activeIndex: number
  showControls?: boolean
  collapsible?: boolean
  defaultCollapsed?: boolean
  onSimulateGesture: (gesture: HudGesture) => void
}

export function G2LensMirror({
  hudText,
  screen,
  confirmStatus,
  connectionStatus,
  connectionDetail,
  lastGesture,
  pinnedCount,
  activeIndex,
  showControls = true,
  collapsible = false,
  defaultCollapsed = false,
  onSimulateGesture,
}: G2LensMirrorProps) {
  const [collapsed, setCollapsed] = useState(collapsible && defaultCollapsed)

  // Auto-expand whenever Confirm Gate, Voice Capture, or Alert Interrupt is active.
  useEffect(() => {
    if (screen === 'confirm-gate' || screen === 'alert-interrupt' || screen === 'voice-capture') {
      setCollapsed(false)
    }
  }, [screen])

  const lines = hudText.split('\n')
  const headlineLine = lines[0] ?? 'TAKYO RADAR'
  const tokensLine = lines[1] ?? ''
  const isConfirmPending = screen === 'confirm-gate' && confirmStatus === 'pending'
  const isAlertInterrupt = screen === 'alert-interrupt'

  const statusLabel =
    connectionStatus === 'connected'
      ? 'G2 LIVE'
      : connectionStatus === 'connecting'
        ? 'SYNCING'
        : 'LENS MIRROR'

  if (collapsible && collapsed) {
    return (
      <section
        aria-label="Compact G2 Lens Mirror"
        className="overflow-hidden rounded-2xl bg-[#0A0A0A] px-3.5 py-3 text-white shadow-[0_6px_20px_rgba(0,0,0,0.12)]"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-emerald-400">
              <Glasses className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className="g2-lens-text truncate font-mono text-[11px] font-medium">
                {headlineLine}
              </div>
              <div className="truncate font-mono text-[10px] text-neutral-400">{tokensLine}</div>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/12 bg-white/8 px-2.5 py-1 text-[10px] font-medium text-neutral-200">
            <span>Lens</span>
            <ChevronDown className="h-3 w-3" />
          </span>
        </button>
      </section>
    )
  }

  return (
    <section
      aria-label="Live G2 Lens Mirror"
      className={cn(
        'relative overflow-hidden rounded-[22px] bg-[#0A0A0A] p-4 text-white shadow-[0_12px_32px_rgba(0,0,0,0.16)]',
        screen === 'confirm-gate' && 'ring-2 ring-emerald-500/60',
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-emerald-500/10 blur-3xl"
      />

      <div className="relative flex items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-emerald-400">
            <Glasses className="h-3.5 w-3.5" />
          </span>
          <div>
            <div className="text-xs font-semibold tracking-tight text-white">
              Live G2 Lens Mirror
            </div>
            <div className="text-[11px] text-neutral-400">
              576 × 288 · {SCREEN_LABELS[screen]}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/8 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-neutral-200">
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                connectionStatus === 'connected'
                  ? 'bg-emerald-400 shadow-[0_0_8px_#4ade80]'
                  : connectionStatus === 'connecting'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-emerald-400/75',
              )}
            />
            {statusLabel}
          </span>

          {collapsible && screen !== 'confirm-gate' && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse Live G2 Lens Mirror"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/12 bg-white/8 text-neutral-300 hover:bg-white/15 cursor-pointer"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Authentic 2:1 (576x288) green monochrome HUD viewport */}
      <div className="relative flex aspect-[2/1] flex-col justify-between rounded-xl border border-emerald-500/20 bg-[#050806] px-3 py-2.5 shadow-inner">
        <pre
          data-testid="g2-lens-output"
          className="g2-lens-text m-0 overflow-x-auto font-mono text-[10px] leading-[1.6] tracking-tight whitespace-pre"
        >
          {lines.join('\n')}
        </pre>

        <div className="flex items-center justify-between gap-2 border-t border-white/8 pt-1.5 text-[10px] text-neutral-400">
          <span className="truncate">{connectionDetail}</span>
          <span className="shrink-0 font-mono text-neutral-300 tabular-nums">
            {activeIndex + 1}/{pinnedCount} · {lastGesture}
          </span>
        </div>
      </div>

      {showControls && (
        <div className="relative mt-3 grid grid-cols-2 gap-1.5">
          {isConfirmPending || isAlertInterrupt ? (
            <>
              <button
                type="button"
                onClick={() => onSimulateGesture('tap')}
                className="flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500 active:scale-[0.98] cursor-pointer"
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>{isAlertInterrupt ? '1x Tap · Act' : '1x Tap · Confirm'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSimulateGesture('double-tap')}
                className="flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-2.5 text-xs font-semibold text-neutral-200 transition hover:bg-white/20 active:scale-[0.98] cursor-pointer"
              >
                <X className="h-3.5 w-3.5 shrink-0" />
                <span>{isAlertInterrupt ? '2x Tap · Dismiss' : '2x Tap · Cancel'}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onSimulateGesture('swipe-up')}
                className="flex items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/8 px-3 py-2 text-xs font-medium text-neutral-100 transition hover:bg-white/15 active:scale-[0.98] cursor-pointer"
              >
                <ArrowUp className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>Swipe Up</span>
              </button>
              <button
                type="button"
                onClick={() => onSimulateGesture('swipe-down')}
                className="flex items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/8 px-3 py-2 text-xs font-medium text-neutral-100 transition hover:bg-white/15 active:scale-[0.98] cursor-pointer"
              >
                <ArrowDown className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>Swipe Down</span>
              </button>
              <button
                type="button"
                onClick={() => onSimulateGesture('tap')}
                className="flex items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/8 px-3 py-2 text-xs font-medium text-neutral-100 transition hover:bg-white/15 active:scale-[0.98] cursor-pointer"
              >
                <MousePointerClick className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>1x Tap</span>
              </button>
              <button
                type="button"
                onClick={() => onSimulateGesture('double-tap')}
                className="flex items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/8 px-3 py-2 text-xs font-medium text-neutral-300 transition hover:bg-white/15 hover:text-white active:scale-[0.98] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                <span>2x Tap</span>
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
