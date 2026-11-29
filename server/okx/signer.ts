import { createHmac } from 'node:crypto'
import type { ServerConfig } from '../config.ts'
import {
  ALLOWED_PRIVATE_PREFIXES,
  OKX_BASE_URL,
  OKX_UNCONFIGURED_REASON,
  type OkxEnvelope,
} from './types.ts'

export class OkxDemoSigner {
  private readonly config: ServerConfig
  private readonly fetchFn: typeof fetch
  private readonly now: () => number

  constructor(deps: { config: ServerConfig; fetchFn?: typeof fetch; now?: () => number }) {
    this.config = deps.config
    this.fetchFn = deps.fetchFn ?? fetch
    this.now = deps.now ?? (() => Date.now())
  }

  async signedRequest<T>(
    method: 'GET' | 'POST',
    requestPath: string,
    body?: Record<string, unknown>,
  ): Promise<OkxEnvelope<T>> {
    const allowed = ALLOWED_PRIVATE_PREFIXES.some(prefix => requestPath.startsWith(prefix))
    if (!allowed) {
      throw new Error(`Blocked non-allowlisted OKX private path: ${requestPath}`)
    }

    const apiKey = this.config.okxDemoApiKey
    const secretKey = this.config.okxDemoSecretKey
    const passphrase = this.config.okxDemoPassphrase
    if (!apiKey || !secretKey || !passphrase) {
      throw new Error(OKX_UNCONFIGURED_REASON)
    }

    const timestamp = new Date(this.now()).toISOString()
    const bodyStr = body ? JSON.stringify(body) : ''
    const prehash = `${timestamp}${method}${requestPath}${bodyStr}`
    const sign = createHmac('sha256', secretKey).update(prehash).digest('base64')

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10_000)

    try {
      const res = await this.fetchFn(`${OKX_BASE_URL}${requestPath}`, {
        method,
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'OK-ACCESS-KEY': apiKey,
          'OK-ACCESS-SIGN': sign,
          'OK-ACCESS-TIMESTAMP': timestamp,
          'OK-ACCESS-PASSPHRASE': passphrase,
          // Mandatory Demo Trading header — NEVER allow live/mainnet execution.
          'x-simulated-trading': '1',
        },
        body: method === 'POST' ? bodyStr : undefined,
        signal: controller.signal,
      })

      if (!res.ok) {
        throw new Error(`OKX Demo API HTTP ${res.status}`)
      }
      const payload = (await res.json()) as OkxEnvelope<T>
      if (payload.code !== '0') {
        const firstRow = payload.data?.[0] as { sCode?: string; sMsg?: string } | undefined
        const detailCode = firstRow?.sCode || payload.code
        const detailMsg = (firstRow?.sMsg || payload.msg || 'Request rejected').trim()
        const modeHint =
          detailCode === '51010'
            ? ' — Switch OKX Demo Account Mode from Spot to Futures / Single-currency margin in OKX Demo Trading → Settings → Account mode.'
            : ''
        throw new Error(`OKX Demo API error ${detailCode}: ${detailMsg}${modeHint}`)
      }
      return payload
    } finally {
      clearTimeout(timer)
    }
  }
}
