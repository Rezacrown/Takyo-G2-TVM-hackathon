import { describe, expect, it } from 'vitest'
import {
  buildRouteHref,
  resolveRouteFromLocation,
  usesHashRouting,
} from '../src/lib/router.ts'

describe('Dual-mode SPA Router (HTTP History API + .ehpk Hash fallback)', () => {
  it('resolves clean History API paths on http/https origins', () => {
    expect(usesHashRouting('https:')).toBe(false)
    expect(usesHashRouting('http:')).toBe(false)

    expect(
      resolveRouteFromLocation({ protocol: 'https:', pathname: '/', hash: '' }),
    ).toBe('home')
    expect(
      resolveRouteFromLocation({ protocol: 'https:', pathname: '/market/', hash: '' }),
    ).toBe('market')
    expect(
      resolveRouteFromLocation({ protocol: 'http:', pathname: '/trade', hash: '' }),
    ).toBe('trade')
    expect(
      resolveRouteFromLocation({ protocol: 'https:', pathname: '/history', hash: '' }),
    ).toBe('history')
    expect(
      resolveRouteFromLocation({ protocol: 'https:', pathname: '/settings', hash: '' }),
    ).toBe('settings')
    expect(
      resolveRouteFromLocation({ protocol: 'https:', pathname: '/unknown-page', hash: '' }),
    ).toBe('home')

    expect(buildRouteHref('market', 'https:')).toBe('/market')
    expect(buildRouteHref('home', 'https:')).toBe('/')
  })

  it('uses hash routing safely inside packaged .ehpk file:// or custom scheme WebViews', () => {
    expect(usesHashRouting('file:')).toBe(true)
    expect(usesHashRouting('evenhub:')).toBe(true)

    expect(
      resolveRouteFromLocation({ protocol: 'file:', pathname: '/index.html', hash: '' }),
    ).toBe('home')
    expect(
      resolveRouteFromLocation({ protocol: 'file:', pathname: '/index.html', hash: '#/market' }),
    ).toBe('market')
    expect(
      resolveRouteFromLocation({ protocol: 'evenhub:', pathname: '/', hash: '#/trade' }),
    ).toBe('trade')
    expect(
      resolveRouteFromLocation({ protocol: 'file:', pathname: '/index.html', hash: '#/bad' }),
    ).toBe('home')

    expect(buildRouteHref('trade', 'file:')).toBe('#/trade')
    expect(buildRouteHref('home', 'file:')).toBe('#/')
  })
})
