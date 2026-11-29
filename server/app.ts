import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { Hono } from 'hono'
import type { LanguageCode } from '../src/shared/types.ts'
import { loadServerConfig, type ServerConfig } from './config.ts'
import { RadarService } from './radar-service.ts'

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
  const radarService = new RadarService({
    config,
    fetchFn: deps.fetchFn,
    now: deps.now,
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
