import { NARRATIVE_CATALOG } from '../src/shared/catalog.ts'
import type { NarrativeId, NewsItem } from '../src/shared/types.ts'
import { classifyHeadlineSentiment } from './sentiment.ts'

export interface RssFeedSource {
  name: string
  url: string
}

export const CRYPTO_RSS_FEEDS: readonly RssFeedSource[] = [
  { name: 'CoinDesk', url: 'https://www.coindesk.com/arc/outboundfeeds/rss/' },
  { name: 'CoinTelegraph', url: 'https://cointelegraph.com/rss' },
  { name: 'Decrypt', url: 'https://decrypt.co/feed' },
  { name: 'CryptoSlate', url: 'https://cryptoslate.com/feed/' },
] as const

const RSS_CACHE_TTL_MS = 5 * 60 * 1000
const MAX_ITEMS_PER_FEED = 12

export interface RssSnapshot {
  items: NewsItem[]
  fetchedAt: number
  fetchedAtIso: string
  healthyFeeds: number
  feedCount: number
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : ''
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = Number.parseInt(hex, 16)
      return Number.isFinite(code) ? String.fromCodePoint(code) : ''
    })
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractTag(block: string, tag: string): string | null {
  const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i')
  const match = block.match(regex)
  if (!match) return null
  const value = decodeXmlEntities(match[1])
  return value || null
}

function extractAtomLink(block: string): string | null {
  const hrefMatch = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i)
  if (hrefMatch?.[1]) return decodeXmlEntities(hrefMatch[1])
  return extractTag(block, 'link')
}

export function matchHeadlineToNarratives(title: string): NarrativeId[] {
  const lower = title.toLowerCase()
  const matched: NarrativeId[] = []

  for (const narrative of NARRATIVE_CATALOG) {
    const hit = narrative.keywords.some(keyword => {
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const boundaryRegex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i')
      return boundaryRegex.test(lower)
    })
    if (hit) {
      matched.push(narrative.id)
    }
  }

  return matched
}

export function parseRssXml(xml: string, sourceName: string): NewsItem[] {
  const items: NewsItem[] = []
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? []
  const entryMatches = itemMatches.length > 0 ? [] : (xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [])
  const blocks = [...itemMatches, ...entryMatches].slice(0, MAX_ITEMS_PER_FEED)

  for (let idx = 0; idx < blocks.length; idx += 1) {
    const block = blocks[idx]
    const title = extractTag(block, 'title')
    const link = extractAtomLink(block) ?? ''
    if (!title) continue

    const rawDate =
      extractTag(block, 'pubDate') ??
      extractTag(block, 'published') ??
      extractTag(block, 'updated') ??
      extractTag(block, 'dc:date')
    let publishedAt: string | null = null
    if (rawDate) {
      const parsed = Date.parse(rawDate)
      if (Number.isFinite(parsed)) {
        publishedAt = new Date(parsed).toISOString()
      }
    }

    items.push({
      id: `${sourceName.toLowerCase()}-${idx}-${title.slice(0, 24).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title,
      link,
      source: sourceName,
      publishedAt,
      matchedNarratives: matchHeadlineToNarratives(title),
      sentiment: classifyHeadlineSentiment(title),
    })
  }

  return items
}

export class RssNewsClient {
  private readonly fetchFn: typeof fetch
  private readonly now: () => number
  private readonly feeds: readonly RssFeedSource[]
  private cache: RssSnapshot | null = null

  constructor(
    deps: {
      fetchFn?: typeof fetch
      now?: () => number
      feeds?: readonly RssFeedSource[]
    } = {},
  ) {
    this.fetchFn = deps.fetchFn ?? fetch
    this.now = deps.now ?? (() => Date.now())
    this.feeds = deps.feeds ?? CRYPTO_RSS_FEEDS
  }

  getCacheStatus(): {
    rssCacheTimestamp: string | null
    rssHealthyFeeds: number
    rssFeedCount: number
  } {
    return {
      rssCacheTimestamp: this.cache?.fetchedAtIso ?? null,
      rssHealthyFeeds: this.cache?.healthyFeeds ?? 0,
      rssFeedCount: this.feeds.length,
    }
  }

  async fetchNews(): Promise<RssSnapshot> {
    const currentTime = this.now()
    if (this.cache && currentTime - this.cache.fetchedAt < RSS_CACHE_TTL_MS) {
      return this.cache
    }

    const results = await Promise.all(
      this.feeds.map(async feed => {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 7_000)
        try {
          const res = await this.fetchFn(feed.url, {
            headers: {
              accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
              'user-agent': 'TakyoRadar/0.1 (+https://takyo.rezacrown.fun)',
            },
            signal: controller.signal,
          })
          if (!res.ok) {
            return { ok: false as const, items: [] as NewsItem[] }
          }
          const xml = await res.text()
          const parsed = parseRssXml(xml, feed.name)
          return { ok: true as const, items: parsed }
        } catch {
          return { ok: false as const, items: [] as NewsItem[] }
        } finally {
          clearTimeout(timer)
        }
      }),
    )

    let healthyFeeds = 0
    const combined: NewsItem[] = []
    const seenTitles = new Set<string>()

    for (const result of results) {
      if (result.ok) {
        healthyFeeds += 1
        for (const item of result.items) {
          const normalized = item.title.toLowerCase()
          if (!seenTitles.has(normalized)) {
            seenTitles.add(normalized)
            combined.push(item)
          }
        }
      }
    }

    combined.sort((a, b) => {
      const aMs = a.publishedAt ? Date.parse(a.publishedAt) : 0
      const bMs = b.publishedAt ? Date.parse(b.publishedAt) : 0
      return bMs - aMs
    })

    const snapshot: RssSnapshot = {
      items: combined,
      fetchedAt: currentTime,
      fetchedAtIso: new Date(currentTime).toISOString(),
      healthyFeeds,
      feedCount: this.feeds.length,
    }

    if (healthyFeeds > 0) {
      this.cache = snapshot
    }
    return snapshot
  }
}
