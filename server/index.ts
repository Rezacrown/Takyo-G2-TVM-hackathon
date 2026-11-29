import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { isOkxDemoConfigured, loadServerConfig } from './config.ts'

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
