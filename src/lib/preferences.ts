import { createDefaultPreferences, sanitizePreferences } from '../shared/catalog.ts'
import type { TraderPreferences } from '../shared/types.ts'

export const PREFERENCES_STORAGE_KEY = 'takyo.preferences.v1'

export function loadBrowserPreferences(): TraderPreferences {
  if (typeof window === 'undefined') {
    return createDefaultPreferences()
  }
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY)
    if (!raw) return createDefaultPreferences()
    return sanitizePreferences(JSON.parse(raw))
  } catch {
    return createDefaultPreferences()
  }
}

export function saveBrowserPreferences(prefs: TraderPreferences): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

export function parseStoredPreferences(raw: string | null): TraderPreferences | null {
  if (!raw) return null
  try {
    return sanitizePreferences(JSON.parse(raw))
  } catch {
    return null
  }
}
