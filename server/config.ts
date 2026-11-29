export const DEFAULT_GROQ_LLM_MODEL = 'qwen/qwen3.8-27b'

export interface ServerConfig {
  port: number
  corsOrigin: string
  maxOrderUsd: number
  groqApiKey?: string
  groqLlmModel?: string
  okxDemoApiKey?: string
  okxDemoSecretKey?: string
  okxDemoPassphrase?: string
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const port = Number.parseInt(env.PORT ?? '3000', 10)
  const maxOrderUsd = Number.parseFloat(env.TAKYO_MAX_ORDER_USD ?? '1000')
  const trimOrUndefined = (val?: string) => {
    const trimmed = val?.trim()
    return trimmed ? trimmed : undefined
  }

  return {
    port: Number.isFinite(port) && port > 0 ? port : 3000,
    corsOrigin: trimOrUndefined(env.TAKYO_CORS_ORIGIN) ?? '*',
    maxOrderUsd: Number.isFinite(maxOrderUsd) && maxOrderUsd > 0 ? maxOrderUsd : 1000,
    groqApiKey: trimOrUndefined(env.GROQ_API_KEY),
    groqLlmModel: trimOrUndefined(env.GROQ_LLM_MODEL) ?? DEFAULT_GROQ_LLM_MODEL,
    okxDemoApiKey: trimOrUndefined(env.OKX_DEMO_API_KEY),
    okxDemoSecretKey: trimOrUndefined(env.OKX_DEMO_SECRET_KEY),
    okxDemoPassphrase: trimOrUndefined(env.OKX_DEMO_PASSPHRASE),
  }
}

export function isOkxDemoConfigured(config: ServerConfig): boolean {
  return Boolean(config.okxDemoApiKey && config.okxDemoSecretKey && config.okxDemoPassphrase)
}
