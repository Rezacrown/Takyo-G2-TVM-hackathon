import { NARRATIVE_CATALOG } from '../src/shared/catalog.ts'
import type {
  HealthResponse,
  LanguageCode,
  NarrativeSnapshot,
  RadarResponse,
  TokenQuote,
} from '../src/shared/types.ts'
import type { AlertsStore } from './alerts-store.ts'
import { isOkxDemoConfigured, type ServerConfig } from './config.ts'
import { OkxPublicClient } from './okx-public.ts'
import { RssNewsClient } from './rss-feeds.ts'
import {
  SentimentEngine,
  summarizeNewsSentiment,
  type NarrativeInputMetrics,
} from './sentiment.ts'

export class RadarService {
  private readonly config: ServerConfig
  private readonly okxPublic: OkxPublicClient
  private readonly rssNews: RssNewsClient
  private readonly sentiment: SentimentEngine
  private readonly alertsStore?: AlertsStore
  private readonly now: () => number

  constructor(deps: {
    config: ServerConfig
    okxPublic?: OkxPublicClient
    alertsStore?: AlertsStore
    fetchFn?: typeof fetch
    now?: () => number
  }) {
    this.config = deps.config
    this.now = deps.now ?? (() => Date.now())
    this.okxPublic = deps.okxPublic ?? new OkxPublicClient({ fetchFn: deps.fetchFn, now: this.now })
    this.rssNews = new RssNewsClient({ fetchFn: deps.fetchFn, now: this.now })
    this.sentiment = new SentimentEngine({
      groqApiKey: deps.config.groqApiKey,
      groqLlmModel: deps.config.groqLlmModel,
      fetchFn: deps.fetchFn,
      now: this.now,
    })
    this.alertsStore = deps.alertsStore
  }

  async getHealth(): Promise<HealthResponse> {
    const okxPublicReachable = await this.okxPublic.checkPublicReachable()
    const rssStatus = this.rssNews.getCacheStatus()

    return {
      ok: true,
      service: 'takyo',
      timestamp: new Date(this.now()).toISOString(),
      okxPublicReachable,
      groqConfigured: Boolean(this.config.groqApiKey),
      okxDemoConfigured: isOkxDemoConfigured(this.config),
      maxOrderUsd: this.config.maxOrderUsd,
      rssCacheTimestamp: rssStatus.rssCacheTimestamp,
      rssHealthyFeeds: rssStatus.rssHealthyFeeds,
      rssFeedCount: rssStatus.rssFeedCount,
    }
  }

  async getRadar(lang: LanguageCode): Promise<RadarResponse> {
    const [marketSnapshot, rssSnapshot] = await Promise.all([
      this.okxPublic.fetchMarketSnapshot(),
      this.rssNews.fetchNews(),
    ])

    const triggeredAlerts = this.alertsStore
      ? this.alertsStore.evaluateAgainstQuotes(marketSnapshot.quotesBySymbol)
      : []

    const inputs: NarrativeInputMetrics[] = NARRATIVE_CATALOG.map(definition => {
      const tokens: TokenQuote[] = []
      for (const symbol of definition.symbols) {
        const quote = marketSnapshot.quotesBySymbol.get(symbol)
        if (quote) tokens.push(quote)
      }

      const avgChange24hPct =
        tokens.length > 0
          ? tokens.reduce((sum, token) => sum + token.change24hPct, 0) / tokens.length
          : 0

      const fundingValues = tokens
        .map(token => token.fundingRate)
        .filter((rate): rate is number => rate !== null)
      const avgFundingRate =
        fundingValues.length > 0
          ? fundingValues.reduce((sum, val) => sum + val, 0) / fundingValues.length
          : null

      const matchedNews = rssSnapshot.items
        .filter(item => item.matchedNarratives.includes(definition.id))
        .slice(0, 6)

      return {
        definition,
        tokens,
        avgChange24hPct,
        avgFundingRate,
        news: matchedNews,
      }
    })

    const scored = await this.sentiment.scoreNarratives(inputs, lang)

    const narratives: NarrativeSnapshot[] = inputs.map(input => {
      const sentimentResult = scored.byNarrative.get(input.definition.id) ?? {
        sentimentScore: 50,
        sentimentDirection: 'NEUTRAL' as const,
        driver: 'Live OKX metrics synced',
      }
      return {
        id: input.definition.id,
        name: input.definition.name,
        shortName: input.definition.shortName,
        description: input.definition.description[lang],
        sentimentScore: sentimentResult.sentimentScore,
        sentimentDirection: sentimentResult.sentimentDirection,
        driver: sentimentResult.driver,
        avgChange24hPct: input.avgChange24hPct,
        avgFundingRate: input.avgFundingRate,
        tokens: input.tokens,
        news: input.news,
        newsSentiment: summarizeNewsSentiment(input.news),
      }
    })

    return {
      lang,
      updatedAt: new Date(this.now()).toISOString(),
      sentimentSource: scored.source,
      rssCacheTimestamp: rssSnapshot.fetchedAtIso,
      rssHealthyFeeds: rssSnapshot.healthyFeeds,
      rssFeedCount: rssSnapshot.feedCount,
      narratives,
      triggeredAlerts,
    }
  }
}
