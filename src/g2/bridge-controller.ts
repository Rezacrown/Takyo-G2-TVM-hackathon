import {
  CreateStartUpPageContainer,
  TextContainerProperty,
  TextContainerUpgrade,
  waitForEvenAppBridge,
  type EvenAppBridge,
} from '@evenrealities/even_hub_sdk'
import { classifyEvenHubEvent, type HudGesture } from './events.ts'

const MAIN_CONTAINER_ID = 1
const MAIN_CONTAINER_NAME = 'takyo_radar'

export type G2ConnectionStatus = 'connecting' | 'connected' | 'browser-preview' | 'error'

export interface G2BridgeCallbacks {
  onGesture: (gesture: HudGesture) => void
  onStatusChange: (status: G2ConnectionStatus, detail: string) => void
}

/**
 * Singleton Even Hub SDK 0.0.16 bridge controller.
 * Ensures createStartUpPageContainer is invoked at most once even under React StrictMode,
 * serializes all BLE/bridge writes, and tears down only on SYSTEM_EXIT_EVENT / ABNORMAL_EXIT_EVENT.
 */
export class G2BridgeController {
  private bridge: EvenAppBridge | null = null
  private unsubscribe: (() => void) | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private initialized = false
  private connectPromise: Promise<void> | null = null
  private lastRenderedContent = ''
  private status: G2ConnectionStatus = 'connecting'
  private statusDetail = 'Connecting to Even G2 bridge...'
  private callbacks: G2BridgeCallbacks | null = null

  attach(initialContent: string, callbacks: G2BridgeCallbacks): () => void {
    this.callbacks = callbacks
    callbacks.onStatusChange(this.status, this.statusDetail)

    if (!this.connectPromise) {
      this.connectPromise = this.connectOnce(initialContent)
    } else if (this.initialized) {
      this.render(initialContent)
    }

    return () => {
      if (this.callbacks === callbacks) {
        this.callbacks = null
      }
    }
  }

  private updateStatus(status: G2ConnectionStatus, detail: string): void {
    this.status = status
    this.statusDetail = detail
    this.callbacks?.onStatusChange(status, detail)
  }

  private async connectOnce(initialContent: string): Promise<void> {
    if (typeof window === 'undefined') {
      this.updateStatus('browser-preview', 'SSR preview mode')
      return
    }

    this.updateStatus('connecting', 'Connecting to Even G2 bridge...')

    try {
      const bridge = await Promise.race([
        waitForEvenAppBridge(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('No Even G2 host bridge detected')), 2_000),
        ),
      ])

      const mainText = new TextContainerProperty({
        xPosition: 0,
        yPosition: 0,
        width: 576,
        height: 288,
        borderWidth: 0,
        borderColor: 5,
        paddingLength: 8,
        containerID: MAIN_CONTAINER_ID,
        containerName: MAIN_CONTAINER_NAME,
        content: initialContent,
        isEventCapture: 1,
      })

      const createResult = await Promise.race([
        this.enqueue(() =>
          bridge.createStartUpPageContainer(
            new CreateStartUpPageContainer({
              containerTotalNum: 1,
              textObject: [mainText],
            }),
          ),
        ),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Running outside Even G2 host')), 2_500),
        ),
      ])

      if (createResult !== 0) {
        this.updateStatus('browser-preview', `Browser Lens Mirror active (host code ${createResult})`)
        return
      }

      this.bridge = bridge
      this.initialized = true
      this.lastRenderedContent = initialContent
      this.updateStatus('connected', 'Connected to Even G2 HUD (576×288)')

      this.unsubscribe = bridge.onEvenHubEvent(event => {
        const gesture = classifyEvenHubEvent(event)
        if (gesture === 'teardown') {
          this.teardown()
          this.updateStatus('browser-preview', 'G2 session closed cleanly')
        }
        this.callbacks?.onGesture(gesture)
      })
    } catch {
      this.updateStatus(
        'browser-preview',
        'Browser Lens Mirror active (open in Even App or Simulator for live G2 bridge)',
      )
    }
  }

  render(content: string): void {
    if (!this.bridge || !this.initialized) return
    if (content === this.lastRenderedContent) return
    this.lastRenderedContent = content

    const bridge = this.bridge
    void this.enqueue(() =>
      bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: MAIN_CONTAINER_ID,
          containerName: MAIN_CONTAINER_NAME,
          contentOffset: 0,
          contentLength: 0,
          content,
        }),
      ),
    )
  }

  requestShutdown(): void {
    if (!this.bridge || !this.initialized) return
    const bridge = this.bridge
    void this.enqueue(() => bridge.shutDownPageContainer(1))
  }

  async readStorage(key: string): Promise<string | null> {
    if (this.connectPromise) {
      await this.connectPromise
    }
    if (!this.bridge) return null
    try {
      const raw = await this.enqueue(() => this.bridge!.getLocalStorage(key))
      return typeof raw === 'string' && raw.length > 0 ? raw : null
    } catch {
      return null
    }
  }

  writeStorage(key: string, value: string): void {
    if (!this.bridge) return
    const bridge = this.bridge
    void this.enqueue(() => bridge.setLocalStorage(key, value))
  }

  teardown(): void {
    if (this.unsubscribe) {
      this.unsubscribe()
      this.unsubscribe = null
    }
    this.initialized = false
  }

  private enqueue<T>(op: () => Promise<T>): Promise<T> {
    const run = this.queue.then(op, op)
    this.queue = run.catch(err => {
      console.error('[Takyo G2Bridge] serialized op failed:', err)
    })
    return run
  }
}

let singleton: G2BridgeController | null = null

export function getG2BridgeController(): G2BridgeController {
  if (!singleton) {
    singleton = new G2BridgeController()
  }
  return singleton
}
