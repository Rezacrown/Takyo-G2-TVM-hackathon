import { describe, expect, it } from 'vitest'
import { createApp } from '../server/app.ts'
import type { ServerConfig } from '../server/config.ts'
import { wrapPcm16ToWav } from '../server/voice-intent.ts'
import { ALL_CATALOG_SYMBOLS, toOkxSwapInstId } from '../src/shared/catalog.ts'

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

describe('Backend HTTP Seam — Price Alerts (#5) & Voice Intent (#4)', () => {
  it('wraps 16 kHz s16le mono PCM with a valid 44-byte RIFF/WAVE header', () => {
    const pcm = new Uint8Array(3200) // 100 ms at 16 kHz mono s16le
    pcm[0] = 0x12
    pcm[1] = 0x34
    const wav = wrapPcm16ToWav(pcm, 16_000, 1)

    expect(wav.byteLength).toBe(44 + 3200)
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    const ascii = (offset: number, len: number) =>
      String.fromCharCode(...wav.slice(offset, offset + len))

    expect(ascii(0, 4)).toBe('RIFF')
    expect(view.getUint32(4, true)).toBe(36 + 3200)
    expect(ascii(8, 4)).toBe('WAVE')
    expect(ascii(12, 4)).toBe('fmt ')
    expect(view.getUint32(16, true)).toBe(16) // PCM fmt chunk size
    expect(view.getUint16(20, true)).toBe(1) // PCM format
    expect(view.getUint16(22, true)).toBe(1) // Mono
    expect(view.getUint32(24, true)).toBe(16_000) // 16 kHz sample rate
    expect(view.getUint32(28, true)).toBe(32_000) // byte rate = 16000 * 1 * 2
    expect(view.getUint16(32, true)).toBe(2) // block align
    expect(view.getUint16(34, true)).toBe(16) // 16-bit
    expect(ascii(36, 4)).toBe('data')
    expect(view.getUint32(40, true)).toBe(3200)
    expect(wav[44]).toBe(0x12)
    expect(wav[45]).toBe(0x34)
  })

  it('arms, evaluates live OKX prices, triggers, acknowledges, and deletes Price Alerts with zero exchange keys', async () => {
    let solPrice = 100
    let currentMs = new Date('2026-11-28T10:00:00.000Z').getTime()

    const fetchMock: typeof fetch = async input => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url.includes('/api/v5/market/tickers')) {
        const data = ALL_CATALOG_SYMBOLS.map(symbol => ({
          instId: toOkxSwapInstId(symbol),
          last: symbol === 'SOL' ? solPrice.toFixed(2) : '50.00',
          open24h: '50.00',
          volCcy24h: '10000',
          ts: String(currentMs),
        }))
        return new Response(JSON.stringify({ code: '0', msg: '', data }), {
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
      return new Response('<rss><channel></channel></rss>', {
        status: 200,
        headers: { 'content-type': 'application/xml' },
      })
    }

    const app = createApp({
      config: makeConfig(),
      fetchFn: fetchMock,
      now: () => currentMs,
    })

    // 1. Arm a relative move_pct ±3% alert for SOL at live price $100 -> bounds [$97, $103]
    const createRes = await app.fetch(
      new Request('http://localhost/api/alerts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ symbol: 'SOL', condition: 'move_pct', movePct: 3 }),
      }),
    )
    expect(createRes.status).toBe(201)
    const created = await createRes.json()
    expect(created.alert.symbol).toBe('SOL')
    expect(created.alert.status).toBe('armed')
    expect(created.alert.upperTargetPrice).toBeCloseTo(103, 2)
    expect(created.alert.lowerTargetPrice).toBeCloseTo(97, 2)

    // 2. Price moves to $104 after market TTL expires -> radar evaluates and exposes triggeredAlerts
    solPrice = 104
    currentMs += 25_000
    const radarRes = await app.fetch(new Request('http://localhost/api/radar?lang=en'))
    expect(radarRes.status).toBe(200)
    const radar = await radarRes.json()
    expect(radar.triggeredAlerts).toHaveLength(1)
    expect(radar.triggeredAlerts[0].id).toBe(created.alert.id)
    expect(radar.triggeredAlerts[0].status).toBe('triggered')
    expect(radar.triggeredAlerts[0].triggeredPrice).toBe(104)

    // 3. Acknowledge alert -> removed from unacknowledged triggeredAlerts
    const ackRes = await app.fetch(
      new Request(`http://localhost/api/alerts/${created.alert.id}/ack`, { method: 'POST' }),
    )
    expect(ackRes.status).toBe(200)
    const ackData = await ackRes.json()
    expect(ackData.alert.status).toBe('acknowledged')

    // 4. Delete alert
    const delRes = await app.fetch(
      new Request(`http://localhost/api/alerts/${created.alert.id}`, { method: 'DELETE' }),
    )
    expect(delRes.status).toBe(200)
    const listRes = await app.fetch(new Request('http://localhost/api/alerts'))
    expect((await listRes.json()).alerts).toHaveLength(0)
  })

  it('parses EN, ID, and mixed Voice Intents deterministically with context inheritance and cap enforcement when GROQ_API_KEY is unset', async () => {
    const fetchMock: typeof fetch = async input => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url.includes('/api/v5/market/tickers')) {
        const data = ALL_CATALOG_SYMBOLS.map(symbol => ({
          instId: toOkxSwapInstId(symbol),
          last: symbol === 'TAO' ? '180.00' : '70.00',
          open24h: '70.00',
          volCcy24h: '10000',
          ts: '1764300000000',
        }))
        return new Response(JSON.stringify({ code: '0', msg: '', data }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url.includes('/api/v5/public/funding-rate')) {
        return new Response(JSON.stringify({ code: '0', msg: '', data: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response('not found', { status: 404 })
    }

    const app = createApp({
      config: makeConfig({ maxOrderUsd: 1000 }),
      fetchFn: fetchMock,
    })

    // 1. Omitted coin inherits activeSymbol ('TAO'); Indonesian phrasing ("Beli 150 dolar")
    const idOrder = await app.fetch(
      new Request('http://localhost/api/voice/intent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          text: 'Beli 150 dolar stop loss 2%',
          context: { activeSymbol: 'TAO', defaultNotionalUsd: 250, language: 'id' },
        }),
      }),
    )
    expect(idOrder.status).toBe(200)
    const idJson = await idOrder.json()
    expect(idJson.ok).toBe(true)
    expect(idJson.source).toBe('deterministic')
    expect(idJson.tool).toBe('propose_open_order')
    expect(idJson.proposal.symbol).toBe('TAO')
    expect(idJson.proposal.side).toBe('long')
    expect(idJson.proposal.notionalUsd).toBe(150)
    expect(idJson.proposal.stopLossPct).toBe(2)

    // 2. Omitted notional inherits defaultNotionalUsd (350)
    const inheritedAmount = await app.fetch(
      new Request('http://localhost/api/voice/intent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          text: 'Short SOL',
          context: { activeSymbol: 'TAO', defaultNotionalUsd: 350, language: 'en' },
        }),
      }),
    )
    const inheritedJson = await inheritedAmount.json()
    expect(inheritedJson.proposal.symbol).toBe('SOL')
    expect(inheritedJson.proposal.side).toBe('short')
    expect(inheritedJson.proposal.notionalUsd).toBe(350)

    // 3. Cap violation rejected cleanly with 400
    const overCap = await app.fetch(
      new Request('http://localhost/api/voice/intent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          text: 'Long SOL 2500 dollars',
          context: { activeSymbol: 'SOL', defaultNotionalUsd: 250, language: 'en' },
        }),
      }),
    )
    expect(overCap.status).toBe(400)
    expect((await overCap.json()).error).toBe('MAX_ORDER_EXCEEDED')

    // 4. Close position, Add margin, Price alert, and Switch view tools
    const closeRes = await app.fetch(
      new Request('http://localhost/api/voice/intent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          text: 'Tutup setengah posisi SOL',
          context: { activeSymbol: 'TAO', language: 'id' },
        }),
      }),
    )
    const closeJson = await closeRes.json()
    expect(closeJson.tool).toBe('propose_close_position')
    expect(closeJson.proposal.symbol).toBe('SOL')
    expect(closeJson.proposal.closePct).toBe(50)

    const alertRes = await app.fetch(
      new Request('http://localhost/api/voice/intent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          text: 'Alert GRAM above 1.25',
          context: { activeSymbol: 'TAO', language: 'en' },
        }),
      }),
    )
    const alertJson = await alertRes.json()
    expect(alertJson.tool).toBe('propose_price_alert')
    expect(alertJson.proposal.symbol).toBe('GRAM')
    expect(alertJson.proposal.alertCondition).toBe('above')
    expect(alertJson.proposal.alertTargetPrice).toBe(1.25)

    const switchRes = await app.fetch(
      new Request('http://localhost/api/voice/intent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          text: 'Buka Trading Session',
          context: { activeSymbol: 'TAO', language: 'id' },
        }),
      }),
    )
    const switchJson = await switchRes.json()
    expect(switchJson.tool).toBe('switch_g2_view')
    expect(switchJson.switchView.view).toBe('session')
  })

  it('transcribes PCM16 audio via Groq Whisper and runs Groq native LLM tool calling without executing trades directly', async () => {
    let whisperCalled = false
    let groqToolsCalled = false
    let tradeEndpointCalled = false

    const fetchMock: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url.includes('api.groq.com/openai/v1/audio/transcriptions')) {
        whisperCalled = true
        return new Response(JSON.stringify({ text: 'Long GRAM 200 dollars' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url.includes('api.groq.com/openai/v1/chat/completions')) {
        groqToolsCalled = true
        const parsed = JSON.parse(String(init?.body ?? '{}'))
        expect(parsed.model).toBe('llama-3.3-70b-versatile')
        expect(Array.isArray(parsed.tools)).toBe(true)
        expect(parsed.tools).toHaveLength(5)
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  tool_calls: [
                    {
                      id: 'call_1',
                      type: 'function',
                      function: {
                        name: 'propose_open_order',
                        arguments: JSON.stringify({
                          symbol: 'GRAM',
                          side: 'long',
                          notionalUsd: 200,
                          stopLossPct: 3,
                        }),
                      },
                    },
                  ],
                },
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
                instId: 'GRAM-USDT-SWAP',
                last: '0.95',
                open24h: '0.92',
                volCcy24h: '50000',
                ts: '1764300000000',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      if (url.includes('/api/v5/trade/')) {
        tradeEndpointCalled = true
      }
      return new Response(JSON.stringify({ code: '0', msg: '', data: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }

    const app = createApp({
      config: makeConfig({ groqApiKey: 'gsk_voice_test' }),
      fetchFn: fetchMock,
    })

    const fakePcm = Buffer.from(new Uint8Array(6400)).toString('base64')
    const res = await app.fetch(
      new Request('http://localhost/api/voice/intent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          audioBase64: fakePcm,
          audioFormat: 'pcm16',
          context: { activeSymbol: 'TAO', defaultNotionalUsd: 250, language: 'en' },
        }),
      }),
    )

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(whisperCalled).toBe(true)
    expect(groqToolsCalled).toBe(true)
    expect(tradeEndpointCalled).toBe(false) // Human-in-the-loop invariant: NEVER executes directly
    expect(json.source).toBe('groq')
    expect(json.transcript).toBe('Long GRAM 200 dollars')
    expect(json.tool).toBe('propose_open_order')
    expect(json.proposal.symbol).toBe('GRAM')
    expect(json.proposal.notionalUsd).toBe(200)
    expect(json.proposal.estimatedPrice).toBeCloseTo(0.95, 2)
  })
})
