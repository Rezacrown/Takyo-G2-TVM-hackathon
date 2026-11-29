// Keep @evenrealities/even_hub_sdk as the first import so shadow-timers
// initialization happens before any native timer IDs are allocated.
import {
  CreateStartUpPageContainer,
  OsEventTypeList,
  TextContainerProperty,
  TextContainerUpgrade,
  waitForEvenAppBridge,
} from '@evenrealities/even_hub_sdk'

const MAIN_CONTAINER_ID = 1
const MAIN_CONTAINER_NAME = 'main'

const statusEl = document.getElementById('status')
function setCompanionStatus(message: string): void {
  if (statusEl) statusEl.textContent = message
}

/**
 * Resolve OsEventTypeList inside a non-null envelope.
 * Protobuf omits zero-value fields on the wire, so CLICK_EVENT (0) arrives as `undefined`.
 */
function eventTypeOf(envelope?: { eventType?: OsEventTypeList }): OsEventTypeList | null {
  if (!envelope) return null
  return envelope.eventType ?? OsEventTypeList.CLICK_EVENT
}

function renderMinimalHud(taps: number, lastGesture: string): string {
  return [
    'NarraPulse · G2 Starter OK',
    `Taps: ${taps} | Last: ${lastGesture}`,
    '',
    '[TAP] Count  [SWIPE] Test  [2x] Exit',
  ].join('\n')
}

async function boot(): Promise<void> {
  const bridge = await waitForEvenAppBridge()

  let taps = 0
  let lastGesture = 'ready'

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
    content: renderMinimalHud(taps, lastGesture),
    isEventCapture: 1,
  })

  const createResult = await bridge.createStartUpPageContainer(
    new CreateStartUpPageContainer({
      containerTotalNum: 1,
      textObject: [mainText],
    }),
  )

  if (createResult !== 0) {
    console.error('createStartUpPageContainer failed:', createResult)
    setCompanionStatus(`G2 page init failed (code ${createResult})`)
    return
  }

  setCompanionStatus('Connected to G2 · check glasses display (taps: 0)')

  let upgradeQueue: Promise<unknown> = Promise.resolve()
  const updateHud = () => {
    const content = renderMinimalHud(taps, lastGesture)
    upgradeQueue = upgradeQueue
      .then(() =>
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
      .catch(err => console.error('textContainerUpgrade failed:', err))
    setCompanionStatus(`Connected to G2 · taps: ${taps} · last: ${lastGesture}`)
  }

  const unsubscribe = bridge.onEvenHubEvent(event => {
    const sysType = eventTypeOf(event.sysEvent)
    const textType = eventTypeOf(event.textEvent)

    if (
      sysType === OsEventTypeList.DOUBLE_CLICK_EVENT ||
      textType === OsEventTypeList.DOUBLE_CLICK_EVENT
    ) {
      void bridge.shutDownPageContainer(1)
      return
    }

    if (
      sysType === OsEventTypeList.SYSTEM_EXIT_EVENT ||
      sysType === OsEventTypeList.ABNORMAL_EXIT_EVENT
    ) {
      unsubscribe()
      setCompanionStatus('Session ended on G2.')
      return
    }

    if (
      textType === OsEventTypeList.SCROLL_TOP_EVENT ||
      sysType === OsEventTypeList.SCROLL_TOP_EVENT
    ) {
      lastGesture = 'swipe-up'
      updateHud()
      return
    }

    if (
      textType === OsEventTypeList.SCROLL_BOTTOM_EVENT ||
      sysType === OsEventTypeList.SCROLL_BOTTOM_EVENT
    ) {
      lastGesture = 'swipe-down'
      updateHud()
      return
    }

    if (
      sysType === OsEventTypeList.LONG_PRESS_EVENT ||
      textType === OsEventTypeList.LONG_PRESS_EVENT
    ) {
      lastGesture = 'long-press'
      updateHud()
      return
    }

    if (sysType === OsEventTypeList.CLICK_EVENT || textType === OsEventTypeList.CLICK_EVENT) {
      taps += 1
      lastGesture = 'tap'
      updateHud()
    }
  })
}

void boot()
