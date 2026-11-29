import { existsSync } from 'node:fs'
import path from 'node:path'
import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { isOkxDemoConfigured, loadServerConfig } from './config.ts'

// Load local .env automatically when present (Node 22 native loader; never overrides existing env vars).
const localEnvPath = path.resolve(process.cwd(), '.env')
if (existsSync(localEnvPath) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(localEnvPath)
  } catch (err) {
    console.warn('[Takyo] Could not load .env:', err instanceof Error ? err.message : err)
  }
}

const config = loadServerConfig()
const app = createApp({ config })

serve(
  {
    fetch: app.fetch,
    port: config.port,
    hostname: '0.0.0.0',
  },
  info => {
    console.log(
      `[Takyo] Backend listening on http://0.0.0.0:${info.port} (groq=${Boolean(config.groqApiKey)}, okxDemo=${isOkxDemoConfigured(config)})`,
    )
  },
)
