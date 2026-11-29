import type { HealthResponse, LanguageCode, RadarResponse } from '../shared/types.ts'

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
