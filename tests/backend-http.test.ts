import { describe, expect, it } from 'vitest'
import { createApp } from '../server/app.ts'
import type { ServerConfig } from '../server/config.ts'

function makeConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  return {
    port: 3000,
    corsOrigin: '*',
    maxOrderUsd: 1000,
    groqApiKey: undefined,
    okxDemoApiKey: undefined,
    okxDemoSecretKey: undefined,
    okxDemoPassphrase: undefined,
    ...overrides,
  }
}

describe('Backend HTTP Seam', () => {
  it('handles CORS OPTIONS preflight with 204 and exposes live config status on GET /health', async () => {
    const fetchMock: typeof fetch = async input => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url.includes('/api/v5/market/tickers')) {
        return new Response(
          JSON.stringify({
            code: '0',
            msg: '',
            data: [
              {
                instId: 'BTC-USDT-SWAP',
                last: '95000',
                open24h: '92000',
                volCcy24h: '10000',
                ts: '1764300000000',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      return new Response('not found', { status: 404 })
    }

    const app = createApp({
      config: makeConfig({
        corsOrigin: 'https://takyo.rezacrown.fun',
        groqApiKey: 'gsk_test_key',
      }),
      fetchFn: fetchMock,
      now: () => new Date('2026-11-28T10:00:00.000Z').getTime(),
    })

    const preflight = await app.fetch(
      new Request('http://localhost/api/radar', {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://takyo.rezacrown.fun',
          'Access-Control-Request-Method': 'GET',
        },
      }),
    )

    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('access-control-allow-origin')).toBe('https://takyo.rezacrown.fun')
    expect(preflight.headers.get('access-control-allow-methods')).toContain('GET')
    expect(preflight.headers.get('access-control-allow-methods')).toContain('OPTIONS')

    const healthRes = await app.fetch(new Request('http://localhost/health'))
    expect(healthRes.status).toBe(200)
    expect(healthRes.headers.get('access-control-allow-origin')).toBe('https://takyo.rezacrown.fun')

    const body = await healthRes.json()
    expect(body).toEqual({
      ok: true,
      service: 'takyo',
      timestamp: '2026-11-28T10:00:00.000Z',
      okxPublicReachable: true,
      groqConfigured: true,
      okxDemoConfigured: false,
      maxOrderUsd: 1000,
      rssCacheTimestamp: null,
      rssHealthyFeeds: 0,
      rssFeedCount: 4,
    })
  })

  it('serves all 8 Narratives (31 OKX SWAP symbols including GRAM) with live RSS cache, per-feed failure tolerance, and deterministic en/id sentiment when GROQ_API_KEY is unset', async () => {
    const { ALL_CATALOG_SYMBOLS, toOkxSwapInstId } = await import('../src/shared/catalog.ts')

    let rssFetchCount = 0
    const tickers = ALL_CATALOG_SYMBOLS.map((symbol, idx) => {
      const open24h = 10 + idx
      // Make AI Agents strongly bullish, Gaming bearish, others mixed
      const deltaPct =
        ['TAO', 'VIRTUAL', 'FET', 'NEAR'].includes(symbol)
          ? 0.08
          : ['IMX', 'GALA', 'AXS', 'SAND'].includes(symbol)
            ? -0.06
            : 0.015
      const last = open24h * (1 + deltaPct)
      return {
        instId: toOkxSwapInstId(symbol),
        last: last.toFixed(4),
        open24h: open24h.toFixed(4),
        volCcy24h: '50000',
        ts: '1764300000000',
      }
    })

    const sampleRss = (title: string, link: string) => `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel>
        <item>
          <title><![CDATA[${title}]]></title>
          <link>${link}</link>
          <pubDate>Sat, 28 Nov 2026 09:30:00 GMT</pubDate>
        </item>
      </channel></rss>`

    const fetchMock: typeof fetch = async input => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url.includes('/api/v5/market/tickers')) {
        return new Response(JSON.stringify({ code: '0', msg: '', data: tickers }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url.includes('/api/v5/public/funding-rate')) {
        const instId = new URL(url).searchParams.get('instId') ?? ''
        const fundingRate = instId.startsWith('TAO') ? '0.0004' : '0.0001'
        return new Response(
          JSON.stringify({ code: '0', msg: '', data: [{ instId, fundingRate }] }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      if (url.includes('coindesk.com')) {
        rssFetchCount += 1
        return new Response(
          sampleRss('Bittensor TAO and AI agent tokens surge on decentralized compute demand', 'https://coindesk.com/ai-surge'),
          { status: 200, headers: { 'content-type': 'application/xml' } },
        )
      }
      if (url.includes('cointelegraph.com')) {
        rssFetchCount += 1
        return new Response(
          sampleRss('Telegram Gram and TON ecosystem volume climbs alongside Solana', 'https://cointelegraph.com/gram-ton'),
          { status: 200, headers: { 'content-type': 'application/xml' } },
        )
      }
      if (url.includes('decrypt.co')) {
        rssFetchCount += 1
        // Simulate 1 failing feed to verify graceful per-feed failure handling
        return new Response('Upstream RSS error', { status: 502 })
      }
      if (url.includes('cryptoslate.com')) {
        rssFetchCount += 1
        return new Response(
          sampleRss('Gaming tokens IMX and GALA slip amid broader NFT outflow', 'https://cryptoslate.com/gaming-slip'),
          { status: 200, headers: { 'content-type': 'application/xml' } },
        )
      }
      return new Response('not found', { status: 404 })
    }

    let currentMs = new Date('2026-11-28T10:00:00.000Z').getTime()
    const app = createApp({
      config: makeConfig(),
      fetchFn: fetchMock,
      now: () => currentMs,
    })

    const enRes = await app.fetch(new Request('http://localhost/api/radar?lang=en'))
    expect(enRes.status).toBe(200)
    const enData = await enRes.json()

    expect(enData.lang).toBe('en')
    expect(enData.sentimentSource).toBe('deterministic')
    expect(enData.rssFeedCount).toBe(4)
    expect(enData.rssHealthyFeeds).toBe(3)
    expect(enData.rssCacheTimestamp).toBe('2026-11-28T10:00:00.000Z')
    expect(enData.narratives).toHaveLength(8)

    const allReturnedSymbols = enData.narratives.flatMap((n: { tokens: { symbol: string }[] }) =>
      n.tokens.map(t => t.symbol),
    )
    expect(allReturnedSymbols).toHaveLength(31)
    expect(allReturnedSymbols).toContain('GRAM')

    const aiAgents = enData.narratives.find((n: { id: string }) => n.id === 'ai-agents')
    const gaming = enData.narratives.find((n: { id: string }) => n.id === 'gaming')
    expect(aiAgents.description.length).toBeGreaterThan(15)
    expect(aiAgents.sentimentDirection).toBe('BULL')
    expect(aiAgents.sentimentScore).toBeGreaterThanOrEqual(65)
    expect(aiAgents.news.some((item: { title: string }) => item.title.includes('Bittensor TAO'))).toBe(true)
    expect(aiAgents.news[0].sentiment).toBe('BULL')
    expect(aiAgents.newsSentiment.direction).toBe('BULL')
    expect(aiAgents.newsSentiment.bullishCount).toBeGreaterThanOrEqual(1)
    expect(aiAgents.tokens[0].fundingRate).toBeCloseTo(0.0004, 6)
    expect(aiAgents.driver.length).toBeGreaterThan(5)

    expect(gaming.sentimentDirection).toBe('BEAR')
    expect(gaming.sentimentScore).toBeLessThanOrEqual(40)
    expect(gaming.news[0].sentiment).toBe('BEAR')
    expect(gaming.newsSentiment.direction).toBe('BEAR')
    expect(gaming.newsSentiment.bearishCount).toBeGreaterThanOrEqual(1)

    // Second request within 5-minute RSS cache window should NOT re-fetch RSS feeds
    currentMs += 60_000
    const idRes = await app.fetch(new Request('http://localhost/api/radar?lang=id'))
    expect(idRes.status).toBe(200)
    const idData = await idRes.json()
    expect(idData.lang).toBe('id')
    expect(rssFetchCount).toBe(4) // Only initial 4 feed attempts, served from 5-min cache

    const aiAgentsId = idData.narratives.find((n: { id: string }) => n.id === 'ai-agents')
    expect(aiAgentsId.driver).not.toBe(aiAgents.driver)
    expect(aiAgentsId.description).not.toBe(aiAgents.description)

    // /health should now report the live RSS cache timestamp and healthy feed count
    const healthRes = await app.fetch(new Request('http://localhost/health'))
    const health = await healthRes.json()
    expect(health.rssCacheTimestamp).toBe('2026-11-28T10:00:00.000Z')
    expect(health.rssHealthyFeeds).toBe(3)
  })

  it('uses Groq llama-3.3-70b-versatile when GROQ_API_KEY is configured and caches per language', async () => {
    const { ALL_CATALOG_SYMBOLS, toOkxSwapInstId } = await import('../src/shared/catalog.ts')

    let groqCalls = 0
    const tickers = ALL_CATALOG_SYMBOLS.map(symbol => ({
      instId: toOkxSwapInstId(symbol),
      last: '100',
      open24h: '95',
      volCcy24h: '25000',
      ts: '1764300000000',
    }))

    const fetchMock: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url.includes('/api/v5/market/tickers')) {
        return new Response(JSON.stringify({ code: '0', msg: '', data: tickers }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url.includes('/api/v5/public/funding-rate')) {
        const instId = new URL(url).searchParams.get('instId') ?? ''
        return new Response(
          JSON.stringify({ code: '0', msg: '', data: [{ instId, fundingRate: '0.0001' }] }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      if (url.includes('api.groq.com/openai/v1/chat/completions')) {
        groqCalls += 1
        const parsedBody = JSON.parse(String(init?.body ?? '{}'))
        expect(parsedBody.model).toBe('llama-3.3-70b-versatile')
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    narratives: [
                      {
                        id: 'ai-agents',
                        sentimentScore: 84,
                        driver: 'TAO breakout on strong decentralized AI compute flows 🚀',
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      return new Response('<rss><channel></channel></rss>', {
        status: 200,
        headers: { 'content-type': 'application/xml' },
      })
    }

    const app = createApp({
      config: makeConfig({ groqApiKey: 'gsk_live_test' }),
      fetchFn: fetchMock,
      now: () => new Date('2026-11-28T10:00:00.000Z').getTime(),
    })

    const first = await app.fetch(new Request('http://localhost/api/radar?lang=en'))
    expect(first.status).toBe(200)
    const firstJson = await first.json()
    expect(firstJson.sentimentSource).toBe('groq')
    const ai = firstJson.narratives.find((n: { id: string }) => n.id === 'ai-agents')
    expect(ai.sentimentScore).toBe(84)
    expect(ai.sentimentDirection).toBe('BULL')
    // Emojis must be stripped for Even G2 compatibility
    expect(ai.driver).toBe('TAO breakout on strong decentralized AI compute flows')

    // Second call within 5 min hits per-language Groq cache
    await app.fetch(new Request('http://localhost/api/radar?lang=en'))
    expect(groqCalls).toBe(1)
  })

  it('returns honest 503 error instead of mock prices when OKX public market API is unreachable', async () => {
    const fetchMock: typeof fetch = async () => new Response('upstream unavailable', { status: 503 })

    const app = createApp({
      config: makeConfig(),
      fetchFn: fetchMock,
    })

    const res = await app.fetch(new Request('http://localhost/api/radar?lang=en'))
    expect(res.status).toBe(503)
    const body = await res.json()
    expect(body.error).toBe('LIVE_MARKET_UNAVAILABLE')
  })
})


