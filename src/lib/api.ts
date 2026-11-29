import type {
  HealthResponse,
  HistoryResponse,
  LanguageCode,
  RadarResponse,
  SessionResponse,
  TradeExecuteRequest,
  TradeExecuteResponse,
} from '../shared/types.ts'

export const PRODUCTION_BACKEND_ORIGIN = 'https://takyo.rezacrown.fun'

/**
 * Resolves the Takyo backend base URL:
 * - Explicit VITE_API_BASE_URL override when set
 * - Relative '' when served over http/https (Vite dev proxy or unified Coolify container)
 * - Production Coolify origin when running inside a packaged .ehpk (file:// or custom WebView scheme)
 */
export function resolveApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim()
  if (configured) {
    return configured.replace(/\/+$/, '')
  }
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol
    if (protocol === 'http:' || protocol === 'https:') {
      return ''
    }
  }
  return PRODUCTION_BACKEND_ORIGIN
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const baseUrl = resolveApiBaseUrl()
  const res = await fetch(`${baseUrl}/health`, {
    headers: { accept: 'application/json' },
    signal,
  })
  if (!res.ok) {
    throw new Error(`Health check failed (HTTP ${res.status})`)
  }
  return (await res.json()) as HealthResponse
}

export async function fetchRadar(lang: LanguageCode, signal?: AbortSignal): Promise<RadarResponse> {
  const baseUrl = resolveApiBaseUrl()
  const res = await fetch(`${baseUrl}/api/radar?lang=${encodeURIComponent(lang)}`, {
    headers: { accept: 'application/json' },
    signal,
  })
  if (!res.ok) {
    let message = `Live radar unavailable (HTTP ${res.status})`
    try {
      const errBody = (await res.json()) as { message?: string }
      if (errBody.message) message = errBody.message
    } catch {
      // ignore non-json error body
    }
    throw new Error(message)
  }
  return (await res.json()) as RadarResponse
}

export async function fetchSession(signal?: AbortSignal): Promise<SessionResponse> {
  const baseUrl = resolveApiBaseUrl()
  const res = await fetch(`${baseUrl}/api/session`, {
    headers: { accept: 'application/json' },
    signal,
  })
  const data = (await res.json()) as SessionResponse
  if (!res.ok && !data.error) {
    throw new Error(`Session sync failed (HTTP ${res.status})`)
  }
  return data
}

export async function fetchHistory(signal?: AbortSignal): Promise<HistoryResponse> {
  const baseUrl = resolveApiBaseUrl()
  const res = await fetch(`${baseUrl}/api/history`, {
    headers: { accept: 'application/json' },
    signal,
  })
  const data = (await res.json()) as HistoryResponse
  if (!res.ok && !data.error) {
    throw new Error(`Order history sync failed (HTTP ${res.status})`)
  }
  return data
}

export async function executeConfirmedTrade(
  payload: TradeExecuteRequest,
): Promise<TradeExecuteResponse> {
  const baseUrl = resolveApiBaseUrl()
  try {
    const res = await fetch(`${baseUrl}/api/trade/execute`, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
    try {
      return (await res.json()) as TradeExecuteResponse
    } catch {
      return {
        ok: false,
        configured: false,
        action: payload.action,
        symbol: payload.symbol,
        message: `Trade request failed (HTTP ${res.status})`,
      }
    }
  } catch (error) {
    return {
      ok: false,
      configured: true,
      action: payload.action,
      symbol: payload.symbol,
      message: error instanceof Error ? error.message : 'Network error reaching Takyo backend',
    }
  }
}
