import { Activity, Clock3, Radar, Settings } from 'lucide-react'
import { cn } from '../lib/utils.ts'

export type CompanionTabId = 'radar' | 'session' | 'history' | 'settings'

export const NAV_TABS: readonly {
  id: CompanionTabId
  label: string
  icon: typeof Radar
}[] = [
  { id: 'radar', label: 'Radar', icon: Radar },
  { id: 'session', label: 'Session', icon: Activity },
  { id: 'history', label: 'History', icon: Clock3 },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const

export interface BottomNavProps {
  activeTab: CompanionTabId
  onSelectTab: (tab: CompanionTabId) => void
}

/**
 * Mobile-first (< 768px) 4-tab bottom pill navigation modeled after docs/design/webview-reference.png.
 */
export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200/80 bg-white/95 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
        {NAV_TABS.map(tab => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={cn(
                'flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] font-medium transition cursor-pointer',
                active
                  ? 'bg-neutral-100 text-neutral-950 font-semibold'
                  : 'text-neutral-500 hover:text-neutral-900',
              )}
            >
              <Icon className={cn('h-[18px] w-[18px]', active ? 'text-neutral-950' : 'text-neutral-500')} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
