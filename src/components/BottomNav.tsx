import { CandlestickChart, Clock3, Compass, Home, Settings } from 'lucide-react'
import { cn } from '../lib/utils.ts'

export type CompanionTabId = 'home' | 'market' | 'trade' | 'history' | 'settings'

export const NAV_TABS: readonly {
  id: CompanionTabId
  label: string
  icon: typeof Home
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'market', label: 'Market', icon: Compass },
  { id: 'trade', label: 'Trade', icon: CandlestickChart },
  { id: 'history', label: 'History', icon: Clock3 },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const

export interface BottomNavProps {
  activeTab: CompanionTabId
  onSelectTab: (tab: CompanionTabId) => void
}

/**
 * Unified mobile-width 5-tab bottom pill navigation anchored cleanly to the centered 430px shell
 * across both mobile WebView and desktop browsers.
 */
export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 border-t border-neutral-200/80 bg-white/95 px-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md sm:border-x"
    >
      <div className="grid grid-cols-5 gap-1">
        {NAV_TABS.map(tab => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[10.5px] font-medium transition cursor-pointer',
                active
                  ? 'bg-neutral-100 text-neutral-950 font-semibold'
                  : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900',
              )}
            >
              <Icon
                className={cn(
                  'h-[18px] w-[18px]',
                  active ? 'text-neutral-950' : 'text-neutral-500',
                )}
              />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
