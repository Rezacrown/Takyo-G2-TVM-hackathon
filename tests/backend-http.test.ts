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

  it('returns honest non-mock unconfigured status on /api/session, /api/history, and /api/trade/execute when OKX_DEMO_* keys are unset, while still enforcing confirmed:true and maxOrderUsd gates', async () => {
    const app = createApp({
      config: makeConfig({ maxOrderUsd: 1000 }),
      fetchFn: async () => new Response('should not hit external network', { status: 500 }),
      now: () => new Date('2026-11-28T10:00:00.000Z').getTime(),
    })

    const sessionRes = await app.fetch(new Request('http://localhost/api/session'))
    expect(sessionRes.status).toBe(200)
    const session = await sessionRes.json()
    expect(session.configured).toBe(false)
    expect(session.positions).toEqual([])
    expect(session.account).toBeNull()
    expect(session.reason).toContain('OKX_DEMO_')

    const historyRes = await app.fetch(new Request('http://localhost/api/history'))
    expect(historyRes.status).toBe(200)
    const history = await historyRes.json()
    expect(history.configured).toBe(false)
    expect(history.orders).toEqual([])
    expect(history.reason).toContain('OKX_DEMO_')

    // Unconfirmed write MUST be rejected with 400
    const unconfirmed = await app.fetch(
      new Request('http://localhost/api/trade/execute', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          confirmed: false,
          action: 'open_order',
          symbol: 'SOL',
          side: 'long',
          notionalUsd: 250,
        }),
      }),
    )
    expect(unconfirmed.status).toBe(400)
    expect((await unconfirmed.json()).error).toBe('CONFIRMATION_REQUIRED')

    // Exceeding TAKYO_MAX_ORDER_USD MUST be rejected with 400
    const overCap = await app.fetch(
      new Request('http://localhost/api/trade/execute', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          confirmed: true,
          action: 'open_order',
          symbol: 'SOL',
          side: 'long',
          notionalUsd: 1500,
        }),
      }),
    )
    expect(overCap.status).toBe(400)
    expect((await overCap.json()).error).toBe('MAX_ORDER_EXCEEDED')

    // Withdrawals / unknown actions MUST be rejected with 400
    const badAction = await app.fetch(
      new Request('http://localhost/api/trade/execute', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          confirmed: true,
          action: 'withdraw',
          symbol: 'SOL',
          amountUsd: 100,
        }),
      }),
    )
    expect(badAction.status).toBe(400)

    // Confirmed & valid write with unset keys returns honest 503 (never synthetic fill)
    const missingKeys = await app.fetch(
      new Request('http://localhost/api/trade/execute', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          confirmed: true,
          action: 'open_order',
          symbol: 'SOL',
          side: 'long',
          notionalUsd: 250,
        }),
      }),
    )
    expect(missingKeys.status).toBe(503)
    const missingBody = await missingKeys.json()
    expect(missingBody.ok).toBe(false)
    expect(missingBody.configured).toBe(false)
    expect(missingBody.ordId).toBeUndefined()
  })

  it('signs every OKX V5 Demo request with x-simulated-trading:1, converts USD notional via live ctVal/lotSz, and executes open, close 50%, close 100%, and add margin', async () => {
    const privateRequests: Array<{ url: string; method: string; headers: Headers; body?: Record<string, unknown> }> = []

    const fetchMock: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      const method = (init?.method ?? 'GET').toUpperCase()
      const headers = new Headers(init?.headers)

      if (url.includes('/api/v5/public/instruments')) {
        return new Response(
          JSON.stringify({
            code: '0',
            msg: '',
            data: [
              {
                instId: 'SOL-USDT-SWAP',
                ctVal: '1',
                lotSz: '0.01',
                minSz: '0.01',
                tickSz: '0.01',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }

      if (url.includes('/api/v5/market/tickers')) {
        return new Response(
          JSON.stringify({
            code: '0',
            msg: '',
            data: [
              {
                instId: 'SOL-USDT-SWAP',
                last: '100.00',
                open24h: '95.00',
                volCcy24h: '50000',
                ts: '1764300000000',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }

      if (url.includes('/api/v5/public/funding-rate')) {
        return new Response(
          JSON.stringify({ code: '0', msg: '', data: [{ instId: 'SOL-USDT-SWAP', fundingRate: '0.0001' }] }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }

      // Every private OKX V5 request MUST include x-simulated-trading: 1 and HMAC headers
      if (url.includes('/api/v5/account/') || url.includes('/api/v5/trade/')) {
        expect(headers.get('x-simulated-trading')).toBe('1')
        expect(headers.get('ok-access-key')).toBe('demo-key-123')
        expect(headers.get('ok-access-passphrase')).toBe('demo-pass')
        expect(headers.get('ok-access-timestamp')).toBe('2026-11-28T10:00:00.000Z')
        expect(headers.get('ok-access-sign')?.length).toBeGreaterThan(20)

        const parsedBody = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined
        privateRequests.push({ url, method, headers, body: parsedBody })

        if (url.includes('/api/v5/account/balance')) {
          return new Response(
            JSON.stringify({
              code: '0',
              msg: '',
              data: [
                {
                  totalEq: '10250.45',
                  uTime: '1764300000000',
                  details: [{ ccy: 'USDT', availBal: '8400.10', upl: '145.35' }],
                },
              ],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }

        if (url.includes('/api/v5/account/positions')) {
          return new Response(
            JSON.stringify({
              code: '0',
              msg: '',
              data: [
                {
                  instId: 'SOL-USDT-SWAP',
                  mgnMode: 'isolated',
                  posSide: 'net',
                  pos: '4.00',
                  avgPx: '96.50',
                  markPx: '100.00',
                  upl: '14.00',
                  uplRatio: '0.145',
                  liqPx: '72.10',
                  lever: '5',
                  margin: '80.00',
                  notionalUsd: '400.00',
                  uTime: '1764300000000',
                },
              ],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }

        if (url.includes('/api/v5/trade/orders-history')) {
          return new Response(
            JSON.stringify({
              code: '0',
              msg: '',
              data: [
                {
                  ordId: '99887766',
                  instId: 'SOL-USDT-SWAP',
                  side: 'buy',
                  posSide: 'net',
                  ordType: 'market',
                  avgPx: '96.50',
                  accFillSz: '4.00',
                  sz: '4.00',
                  pnl: '0',
                  state: 'filled',
                  reduceOnly: 'false',
                  cTime: '1764299000000',
                  uTime: '1764299001000',
                },
              ],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }

        if (url.includes('/api/v5/trade/order')) {
          return new Response(
            JSON.stringify({
              code: '0',
              msg: '',
              data: [{ ordId: '55443322', sCode: '0', sMsg: '' }],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }

        if (url.includes('/api/v5/trade/close-position')) {
          return new Response(
            JSON.stringify({
              code: '0',
              msg: '',
              data: [{ instId: 'SOL-USDT-SWAP', posSide: 'net' }],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }

        if (url.includes('/api/v5/account/position/margin-balance')) {
          return new Response(
            JSON.stringify({
              code: '0',
              msg: '',
              data: [{ instId: 'SOL-USDT-SWAP', amt: '500', type: 'add' }],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }
      }

      return new Response('not found', { status: 404 })
    }

    const app = createApp({
      config: makeConfig({
        okxDemoApiKey: 'demo-key-123',
        okxDemoSecretKey: 'demo-secret-xyz',
        okxDemoPassphrase: 'demo-pass',
        maxOrderUsd: 1000,
      }),
      fetchFn: fetchMock,
      now: () => new Date('2026-11-28T10:00:00.000Z').getTime(),
    })

    // 1. Live Session
    const sessionRes = await app.fetch(new Request('http://localhost/api/session'))
    expect(sessionRes.status).toBe(200)
    const session = await sessionRes.json()
    expect(session.configured).toBe(true)
    expect(session.account.totalEquityUsd).toBeCloseTo(10250.45, 2)
    expect(session.positions).toHaveLength(1)
    expect(session.positions[0].symbol).toBe('SOL')
    expect(session.positions[0].side).toBe('long')

    // 2. Live Order History
    const historyRes = await app.fetch(new Request('http://localhost/api/history'))
    expect(historyRes.status).toBe(200)
    const history = await historyRes.json()
    expect(history.configured).toBe(true)
    expect(history.orders).toHaveLength(1)
    expect(history.orders[0].ordId).toBe('99887766')

    // 3. Confirmed Open Order ($250 at $100/SOL with ctVal=1, lotSz=0.01 -> sz="2.50", isolated, SL 3% -> $97.00)
    const openRes = await app.fetch(
      new Request('http://localhost/api/trade/execute', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          confirmed: true,
          action: 'open_order',
          symbol: 'SOL',
          side: 'long',
          notionalUsd: 250,
          stopLossPct: 3,
        }),
      }),
    )
    expect(openRes.status).toBe(200)
    const openJson = await openRes.json()
    expect(openJson.ok).toBe(true)
    expect(openJson.ordId).toBe('55443322')
    expect(openJson.executedContracts).toBe('2.50')

    const openCall = privateRequests.find(
      req => req.method === 'POST' && req.url.endsWith('/api/v5/trade/order'),
    )
    expect(openCall?.body?.tdMode).toBe('isolated')
    expect(openCall?.body?.ordType).toBe('market')
    expect(openCall?.body?.side).toBe('buy')
    expect(openCall?.body?.sz).toBe('2.50')
    expect(Array.isArray(openCall?.body?.attachAlgoOrds)).toBe(true)

    // 4. Close 50% (4.00 contracts -> reduceOnly sell sz="2.00")
    const close50Res = await app.fetch(
      new Request('http://localhost/api/trade/execute', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          confirmed: true,
          action: 'close_position',
          symbol: 'SOL',
          closePct: 50,
        }),
      }),
    )
    expect(close50Res.status).toBe(200)
    const close50Json = await close50Res.json()
    expect(close50Json.ok).toBe(true)
    expect(close50Json.executedContracts).toBe('2.00')

    // 5. Close 100% (/api/v5/trade/close-position)
    const close100Res = await app.fetch(
      new Request('http://localhost/api/trade/execute', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          confirmed: true,
          action: 'close_position',
          symbol: 'SOL',
          closePct: 100,
        }),
      }),
    )
    expect(close100Res.status).toBe(200)
    expect((await close100Res.json()).ok).toBe(true)
    expect(privateRequests.some(req => req.url.includes('/api/v5/trade/close-position'))).toBe(true)

    // 6. Add $500 Margin (/api/v5/account/position/margin-balance)
    const addMarginRes = await app.fetch(
      new Request('http://localhost/api/trade/execute', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          confirmed: true,
          action: 'add_margin',
          symbol: 'SOL',
          amountUsd: 500,
        }),
      }),
    )
    expect(addMarginRes.status).toBe(200)
    expect((await addMarginRes.json()).ok).toBe(true)
    const marginCall = privateRequests.find(req => req.url.includes('/api/v5/account/position/margin-balance'))
    expect(marginCall?.body?.type).toBe('add')
    expect(marginCall?.body?.amt).toBe('500')

    // 7. Below minSz ($0.50 at $100/SOL with minSz=0.01 -> min $1.00) must reject 400 (never silently upsize)
    const tinyOrderRes = await app.fetch(
      new Request('http://localhost/api/trade/execute', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          confirmed: true,
          action: 'open_order',
          symbol: 'SOL',
          side: 'long',
          notionalUsd: 0.5,
        }),
      }),
    )
    expect(tinyOrderRes.status).toBe(400)
    expect((await tinyOrderRes.json()).error).toBe('CONTRACT_SIZING_ERROR')
  })
})


