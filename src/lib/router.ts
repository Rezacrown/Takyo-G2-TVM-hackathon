import { useCallback, useEffect, useState } from 'react'

export type AppRouteId = 'home' | 'market' | 'trade' | 'history' | 'settings'

export const ROUTE_PATHS: Record<AppRouteId, string> = {
  home: '/',
  market: '/market',
  trade: '/trade',
  history: '/history',
  settings: '/settings',
}

const ROUTE_TITLES: Record<AppRouteId, string> = {
  home: 'Takyo — Even G2 Narrative Radar',
  market: 'Market · Takyo',
  trade: 'Trade · Takyo',
  history: 'History · Takyo',
  settings: 'Settings · Takyo',
}

const PATH_TO_ROUTE: Record<string, AppRouteId> = {
  '/': 'home',
  '/home': 'home',
  '/market': 'market',
  '/trade': 'trade',
  '/history': 'history',
  '/settings': 'settings',
}

export function usesHashRouting(protocol: string): boolean {
  return protocol !== 'http:' && protocol !== 'https:'
}

function normalizePath(raw: string): string {
  const cleaned = raw.split('?')[0]?.trim() || '/'
  const withLeadingSlash = cleaned.startsWith('/') ? cleaned : `/${cleaned}`
  return withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, '') : '/'
}

export function resolveRouteFromLocation(loc: {
  protocol: string
  pathname: string
  hash: string
}): AppRouteId {
  if (usesHashRouting(loc.protocol)) {
    const hashPath = loc.hash.replace(/^#/, '')
    return PATH_TO_ROUTE[normalizePath(hashPath || '/')] ?? 'home'
  }
  return PATH_TO_ROUTE[normalizePath(loc.pathname)] ?? 'home'
}

export function buildRouteHref(
  route: AppRouteId,
  protocol = typeof window !== 'undefined' ? window.location.protocol : 'https:',
): string {
  const path = ROUTE_PATHS[route]
  return usesHashRouting(protocol) ? `#${path}` : path
}

/**
 * Dual-mode SPA router:
 * - Uses native History API URLs (`/`, `/market`, `/trade`, `/history`, `/settings`) on HTTP/HTTPS
 *   (Coolify, desktop/mobile browser, Even Hub Simulator) so Back/Forward & deep links work naturally.
 * - Automatically falls back to Hash routing (`#/market`, ...) inside packaged `.ehpk` WebViews
 *   (`file://` / custom schemes) to avoid SecurityError or broken relative assets.
 */
export function useAppRouter() {
  const [route, setRoute] = useState<AppRouteId>(() =>
    typeof window !== 'undefined' ? resolveRouteFromLocation(window.location) : 'home',
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const sync = () => setRoute(resolveRouteFromLocation(window.location))
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [])

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = ROUTE_TITLES[route]
    }
  }, [route])

  const navigate = useCallback((nextRoute: AppRouteId) => {
    setRoute(nextRoute)
    if (typeof window === 'undefined') return
    const targetPath = ROUTE_PATHS[nextRoute]
    try {
      if (usesHashRouting(window.location.protocol)) {
        const nextHash = `#${targetPath}`
        if (window.location.hash !== nextHash) {
          window.location.hash = nextHash
        }
      } else if (normalizePath(window.location.pathname) !== targetPath) {
        window.history.pushState({ route: nextRoute }, '', targetPath)
      }
      window.scrollTo({ top: 0, behavior: 'auto' })
    } catch {
      // Keep React state navigation working even in strictly sandboxed WebViews.
    }
  }, [])

  return { route, navigate }
}
