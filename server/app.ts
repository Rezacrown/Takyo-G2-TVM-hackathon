import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { Hono } from 'hono'
import type {
  CreateAlertRequest,
  LanguageCode,
  TradeExecuteRequest,
  VoiceIntentRequest,
} from '../src/shared/types.ts'
import { AlertsStore } from './alerts-store.ts'
import { loadServerConfig, type ServerConfig } from './config.ts'
import { OkxDemoClient } from './okx-demo.ts'
import { OkxPublicClient } from './okx-public.ts'
import { RadarService } from './radar-service.ts'
import { VoiceIntentService } from './voice-intent.ts'

export interface AppDependencies {
  config?: ServerConfig
  fetchFn?: typeof fetch
  now?: () => number
  staticDir?: string
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

export function createApp(deps: AppDependencies = {}): Hono {
  const config = deps.config ?? loadServerConfig()
  const okxPublic = new OkxPublicClient({ fetchFn: deps.fetchFn, now: deps.now })
  const alertsStore = new AlertsStore({ okxPublic, now: deps.now })
  const radarService = new RadarService({
    config,
    okxPublic,
    alertsStore,
    fetchFn: deps.fetchFn,
    now: deps.now,
  })
  const okxDemo = new OkxDemoClient({
    config,
    okxPublic,
    fetchFn: deps.fetchFn,
    now: deps.now,
  })
  const voiceIntentService = new VoiceIntentService({
    config,
    okxPublic,
    fetchFn: deps.fetchFn,
  })

  const app = new Hono()

  app.use('*', async (c, next) => {
    const applyCors = () => {
      c.header('Access-Control-Allow-Origin', config.corsOrigin)
      c.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
      c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With')
      c.header('Access-Control-Max-Age', '86400')
    }

    if (c.req.method === 'OPTIONS') {
      applyCors()
      return c.body(null, 204)
    }

    await next()
    applyCors()
  })

  app.get('/health', async c => {
    const health = await radarService.getHealth()
    return c.json(health)
  })

  app.get('/api/radar', async c => {
    const rawLang = c.req.query('lang')
    const lang: LanguageCode = rawLang === 'id' ? 'id' : 'en'

    try {
      const radar = await radarService.getRadar(lang)
      return c.json(radar)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to reach live OKX market feed'
      return c.json(
        {
          error: 'LIVE_MARKET_UNAVAILABLE',
          message,
        },
        503,
      )
    }
  })

  app.get('/api/session', async c => {
    try {
      const session = await okxDemo.getSession()
      return c.json(session)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to reach OKX V5 Demo session'
      return c.json(
        {
          configured: true,
          updatedAt: new Date(deps.now ? deps.now() : Date.now()).toISOString(),
          account: null,
          positions: [],
          error: message,
        },
        502,
      )
    }
  })

  app.get('/api/history', async c => {
    try {
      const history = await okxDemo.getHistory()
      return c.json(history)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to reach OKX V5 Demo order history'
      return c.json(
        {
          configured: true,
          updatedAt: new Date(deps.now ? deps.now() : Date.now()).toISOString(),
          orders: [],
          error: message,
        },
        502,
      )
    }
  })

  app.post('/api/trade/execute', async c => {
    let payload: TradeExecuteRequest
    try {
      payload = (await c.req.json()) as TradeExecuteRequest
    } catch {
      return c.json(
        {
          ok: false,
          configured: false,
          action: '',
          symbol: '',
          error: 'INVALID_JSON',
          message: 'Request body must be valid JSON.',
        },
        400,
      )
    }

    const result = await okxDemo.executeConfirmedTrade(payload)
    return c.json(result.body, result.status as 200 | 400 | 502 | 503)
  })

  app.get('/api/alerts', async c => {
    const response = await alertsStore.listAlerts()
    return c.json(response)
  })

  app.post('/api/alerts', async c => {
    let payload: CreateAlertRequest
    try {
      payload = (await c.req.json()) as CreateAlertRequest
    } catch {
      return c.json({ ok: false, error: 'INVALID_JSON', message: 'Invalid JSON body.' }, 400)
    }

    const created = await alertsStore.createAlert(payload)
    if (!created.ok) {
      return c.json(
        { ok: false, error: created.error, message: created.message },
        created.status as 400 | 503,
      )
    }
    return c.json({ ok: true, alert: created.alert }, 201)
  })

  app.post('/api/alerts/:id/ack', c => {
    const alert = alertsStore.acknowledgeAlert(c.req.param('id'))
    if (!alert) {
      return c.json({ ok: false, error: 'NOT_FOUND', message: 'Alert not found.' }, 404)
    }
    return c.json({ ok: true, alert })
  })

  app.delete('/api/alerts/:id', c => {
    const deleted = alertsStore.deleteAlert(c.req.param('id'))
    if (!deleted) {
      return c.json({ ok: false, error: 'NOT_FOUND', message: 'Alert not found.' }, 404)
    }
    return c.json({ ok: true })
  })

  app.post('/api/voice/intent', async c => {
    let payload: VoiceIntentRequest
    try {
      payload = (await c.req.json()) as VoiceIntentRequest
    } catch {
      return c.json(
        {
          ok: false,
          configured: Boolean(config.groqApiKey),
          source: 'deterministic',
          transcript: '',
          error: 'INVALID_JSON',
          message: 'Request body must be valid JSON.',
        },
        400,
      )
    }

    const result = await voiceIntentService.handleVoiceIntent(payload)
    return c.json(result.body, result.status as 200 | 400 | 422 | 502 | 503)
  })

  // Production static asset serving when built dist/ directory exists.
  const staticDir = deps.staticDir ?? path.resolve(process.cwd(), 'dist')
  if (existsSync(path.join(staticDir, 'index.html'))) {
    app.get('*', async c => {
      if (c.req.path.startsWith('/api/')) {
        return c.json({ error: 'NOT_FOUND' }, 404)
      }
      const requestedPath = c.req.path === '/' ? 'index.html' : c.req.path.replace(/^\/+/, '')
      const safePath = path.resolve(staticDir, requestedPath)
      const staticDirPrefix = staticDir.endsWith(path.sep) ? staticDir : `${staticDir}${path.sep}`
      const resolvedTarget =
        safePath.startsWith(staticDirPrefix) && existsSync(safePath)
          ? safePath
          : path.join(staticDir, 'index.html')

      try {
        const body = await readFile(resolvedTarget)
        const ext = path.extname(resolvedTarget).toLowerCase()
        return new Response(body, {
          status: 200,
          headers: {
            'content-type': MIME_TYPES[ext] ?? 'application/octet-stream',
          },
        })
      } catch {
        return c.text('Not Found', 404)
      }
    })
  }

  return app
}
