/**
 * Numeric values matching @evenrealities/even_hub_sdk OsEventTypeList.
 * Kept pure so unit tests and reducers never trigger SDK shadow-timers side effects.
 */
export const OS_EVENT = {
  CLICK_EVENT: 0,
  SCROLL_TOP_EVENT: 1,
  SCROLL_BOTTOM_EVENT: 2,
  DOUBLE_CLICK_EVENT: 3,
  FOREGROUND_ENTER_EVENT: 4,
  FOREGROUND_EXIT_EVENT: 5,
  ABNORMAL_EXIT_EVENT: 6,
  SYSTEM_EXIT_EVENT: 7,
  IMU_DATA_REPORT: 8,
  LONG_PRESS_EVENT: 9,
  LONG_PRESS_RELEASE_EVENT: 10,
} as const

export interface EvenHubEventEnvelope {
  eventType?: number
}

export interface EvenHubEventShape {
  sysEvent?: EvenHubEventEnvelope
  textEvent?: EvenHubEventEnvelope
  listEvent?: EvenHubEventEnvelope
}

export type HudGesture =
  | 'tap'
  | 'double-tap'
  | 'swipe-up'
  | 'swipe-down'
  | 'long-press'
  | 'long-press-release'
  | 'teardown'
  | 'ignore'

/**
 * Resolve OsEventTypeList strictly inside a non-null envelope.
 * Protobuf omits zero-value fields on the wire, so CLICK_EVENT (0) arrives as `undefined`.
 */
export function eventTypeOf(envelope?: EvenHubEventEnvelope): number | null {
  if (!envelope) return null
  return envelope.eventType ?? OS_EVENT.CLICK_EVENT
}

export function classifyEvenHubEvent(event: EvenHubEventShape): HudGesture {
  const sysType = eventTypeOf(event.sysEvent)
  const textType = eventTypeOf(event.textEvent)
  const listType = eventTypeOf(event.listEvent)

  const types = [sysType, textType, listType].filter((t): t is number => t !== null)
  if (types.length === 0) return 'ignore'

  // Tear down only on SYSTEM_EXIT_EVENT or ABNORMAL_EXIT_EVENT (never FOREGROUND_EXIT_EVENT).
  if (
    types.includes(OS_EVENT.SYSTEM_EXIT_EVENT) ||
    types.includes(OS_EVENT.ABNORMAL_EXIT_EVENT)
  ) {
    return 'teardown'
  }

  // Always check DOUBLE_CLICK_EVENT strictly before CLICK_EVENT.
  if (types.includes(OS_EVENT.DOUBLE_CLICK_EVENT)) {
    return 'double-tap'
  }

  if (types.includes(OS_EVENT.SCROLL_TOP_EVENT)) {
    return 'swipe-up'
  }

  if (types.includes(OS_EVENT.SCROLL_BOTTOM_EVENT)) {
    return 'swipe-down'
  }

  if (types.includes(OS_EVENT.LONG_PRESS_RELEASE_EVENT)) {
    return 'long-press-release'
  }

  if (types.includes(OS_EVENT.LONG_PRESS_EVENT)) {
    return 'long-press'
  }

  if (types.includes(OS_EVENT.CLICK_EVENT)) {
    return 'tap'
  }

  return 'ignore'
}
