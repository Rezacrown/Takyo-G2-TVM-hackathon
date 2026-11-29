#!/usr/bin/env node
/**
 * Automated Headless Even Hub Simulator E2E Verification Gate for Takyo.
 *
 * Launches the built unified Takyo server (dist/ + /api/*) on a dedicated local
 * port, attaches `xvfb-run -a evenhub-simulator` with `--automation-port`, drives
 * real G2 gestures (`click`, `down`, `double_click`), verifies `576x288` RGBA PNG
 * glasses captures update across screens, and asserts ZERO console errors.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const SERVER_PORT = Number(process.env.TAKYO_E2E_PORT || 3099)
const SIM_PORT = Number(process.env.TAKYO_SIM_PORT || 9898)
const OUT_DIR = path.resolve(process.cwd(), 'tmp-e2e')
const DIST_INDEX = path.resolve(process.cwd(), 'dist', 'index.html')

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`E2E assertion failed: ${message}`)
  }
}

function parsePngDimensions(buf) {
  // PNG signature (8 bytes) + IHDR length (4) + "IHDR" (4) + width (4 BE) + height (4 BE)
  assert(buf.length >= 24, `PNG buffer too small (${buf.length} bytes)`)
  const sig = buf.subarray(0, 8)
  const expectedSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  assert(sig.equals(expectedSig), 'Response is not a valid PNG image')
  const width = buf.readUInt32BE(16)
  const height = buf.readUInt32BE(20)
  return { width, height }
}

async function waitForUrl(url, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs
  let lastError = 'timeout'
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url)
      if (res.ok) return res
      lastError = `HTTP ${res.status}`
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err)
    }
    await sleep(300)
  }
  throw new Error(`Timed out waiting for ${url} (${lastError})`)
}

async function captureGlasses(name) {
  const res = await fetch(`http://127.0.0.1:${SIM_PORT}/api/screenshot/glasses`)
  assert(res.ok, `GET /api/screenshot/glasses returned HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  const { width, height } = parsePngDimensions(buf)
  assert(
    width === 576 && height === 288,
    `Expected 576x288 G2 PNG for ${name}, got ${width}x${height}`,
  )
  writeFileSync(path.join(OUT_DIR, `${name}.png`), buf)
  return buf
}

async function sendGesture(action) {
  const res = await fetch(`http://127.0.0.1:${SIM_PORT}/api/input`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action }),
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`POST /api/input (${action}) failed: HTTP ${res.status} ${body}`)
  }
  await sleep(650)
}

async function fetchConsoleErrors() {
  const res = await fetch(`http://127.0.0.1:${SIM_PORT}/api/console`)
  assert(res.ok, `GET /api/console returned HTTP ${res.status}`)
  const data = await res.json()
  const entries = Array.isArray(data) ? data : (data.logs ?? data.messages ?? data.entries ?? [])
  return entries.filter(item => {
    const level = String(item?.level ?? item?.type ?? '').toLowerCase()
    return level === 'error'
  })
}

function cleanupProcess(child) {
  if (!child || child.killed) return
  try {
    child.kill('SIGTERM')
  } catch {
    // ignore
  }
}

async function main() {
  assert(
    existsSync(DIST_INDEX),
    'dist/index.html not found. Run `npm run build` before `npm run test:e2e:sim`.',
  )
  mkdirSync(OUT_DIR, { recursive: true })

  // Ensure no leftover simulator process holds the automation port.
  spawnSync('pkill', ['-f', '[s]im-linux-x64'], { stdio: 'ignore' })

  const serverEntry = existsSync(path.resolve(process.cwd(), 'dist-server', 'index.mjs'))
    ? ['node', ['dist-server/index.mjs']]
    : ['npx', ['tsx', 'server/index.ts']]

  console.log(`[E2E] Starting Takyo server on http://127.0.0.1:${SERVER_PORT}...`)
  const serverProc = spawn(serverEntry[0], serverEntry[1], {
    env: { ...process.env, PORT: String(SERVER_PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let simProc = null

  try {
    const healthRes = await waitForUrl(`http://127.0.0.1:${SERVER_PORT}/health`, 15_000)
    const health = await healthRes.json()
    assert(health.ok === true, 'Server /health did not return { ok: true }')
    console.log(`[E2E] Server healthy (maxOrderUsd=$${health.maxOrderUsd})`)

    const radarRes = await waitForUrl(`http://127.0.0.1:${SERVER_PORT}/api/radar?lang=en`, 20_000)
    assert(
      Boolean(radarRes.headers.get('access-control-allow-origin')),
      'Missing Access-Control-Allow-Origin header on /api/radar',
    )
    const radar = await radarRes.json()
    assert(
      Array.isArray(radar.narratives) && radar.narratives.length === 8,
      `Expected 8 live narratives, got ${radar.narratives?.length}`,
    )
    console.log(`[E2E] Live OKX + RSS radar ready (${radar.narratives.length} narratives)`)

    console.log(`[E2E] Launching headless evenhub-simulator on port ${SIM_PORT}...`)
    simProc = spawn(
      'xvfb-run',
      [
        '-a',
        'npx',
        'evenhub-simulator',
        `http://127.0.0.1:${SERVER_PORT}`,
        '--automation-port',
        String(SIM_PORT),
      ],
      {
        env: process.env,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )

    // Wait for simulator automation endpoint + initial G2 HUD render.
    await waitForUrl(`http://127.0.0.1:${SIM_PORT}/api/screenshot/glasses`, 25_000)
    await sleep(3_000)

    // 1. Root Narrative Radar screen (vertical coins)
    const imgRadar1 = await captureGlasses('01-radar-root')
    console.log(`[E2E] Captured 01-radar-root.png (576x288, ${imgRadar1.length} bytes)`)

    // 2. Single-tap -> Select Coin vertical screen (1st coin highlighted)
    await sendGesture('click')
    const imgCoin1 = await captureGlasses('02-token-select')
    assert(!imgCoin1.equals(imgRadar1), 'Screen did not update after click (Radar -> Select Coin)')
    console.log(`[E2E] Captured 02-token-select.png (pixel diff verified)`)

    // 3. Scroll down -> Select 2nd coin inside the Narrative
    await sendGesture('down')
    const imgCoin2 = await captureGlasses('03-token-select-coin2')
    assert(!imgCoin2.equals(imgCoin1), 'Screen did not update after down (Select Coin 1 -> Coin 2)')
    console.log(`[E2E] Captured 03-token-select-coin2.png (2nd coin highlight verified)`)

    // 4. Single-tap -> Vertical Quick Actions menu for the chosen 2nd coin
    await sendGesture('click')
    const imgQuick = await captureGlasses('04-quick-actions-vertical')
    assert(!imgQuick.equals(imgCoin2), 'Screen did not update after click (Select Coin -> Quick Actions)')
    console.log(`[E2E] Captured 04-quick-actions-vertical.png (vertical Quick Actions verified)`)

    // 5. Single-tap -> Confirm Gate (for Long chosen coin)
    await sendGesture('click')
    const imgConfirm = await captureGlasses('05-confirm-gate')
    assert(
      !imgConfirm.equals(imgQuick),
      'Screen did not update after click (Quick Actions -> Confirm Gate)',
    )
    console.log(`[E2E] Captured 05-confirm-gate.png (Confirm Gate verified)`)

    // 6. Double-tap x3 -> Confirm Gate -> Quick Actions -> Select Coin -> Radar
    await sendGesture('double_click') // -> quick-actions
    await sendGesture('double_click') // -> token-select
    await sendGesture('double_click') // -> narrative-radar
    const imgBack = await captureGlasses('06-radar-after-cancel')
    assert(
      !imgBack.equals(imgConfirm) && !imgBack.equals(imgQuick),
      'Screen did not return to Narrative Radar after double_click chain',
    )
    console.log(`[E2E] Captured 06-radar-after-cancel.png (cancel & back-chain verified)`)

    // 7. Scroll down -> 2nd Pinned Narrative, then scroll up -> back to 1st Pinned Narrative
    await sendGesture('down')
    const imgNarr2 = await captureGlasses('07-radar-narrative-2')
    assert(!imgNarr2.equals(imgBack), 'Screen did not update after down (2nd Pinned Narrative)')
    console.log(`[E2E] Captured 07-radar-narrative-2.png (down scroll verified)`)

    await sendGesture('up')
    const imgNarr1Again = await captureGlasses('08-radar-narrative-1-up')
    assert(!imgNarr1Again.equals(imgNarr2), 'Screen did not update after up (1st Pinned Narrative)')
    console.log(`[E2E] Captured 08-radar-narrative-1-up.png (up scroll verified)`)

    // 8. Select Coin -> scroll 3 items down (to TRADING SESSION shortcut) -> click
    await sendGesture('click') // token-select (index 0: coin 1)
    await sendGesture('down') // index 1: coin 2
    await sendGesture('down') // index 2: coin 3
    await sendGesture('down') // index 3: TRADING SESSION
    await sendGesture('click') // open trading-session
    const imgSession = await captureGlasses('09-trading-session')
    assert(
      !imgSession.equals(imgNarr1Again) && !imgSession.equals(imgConfirm),
      'Screen did not update to distinct Trading Session screen',
    )
    console.log(`[E2E] Captured 09-trading-session.png (Trading Session verified)`)

    // 9. Assert zero console errors
    const errors = await fetchConsoleErrors()
    if (errors.length > 0) {
      console.error('[E2E] Console errors detected:', JSON.stringify(errors, null, 2))
    }
    assert(errors.length === 0, `Expected 0 console errors, found ${errors.length}`)

    console.log('[E2E] ALL HEADLESS SIMULATOR CHECKS PASSED (9 screens, vertical coin select + actions verified, 0 console errors)')
  } finally {
    cleanupProcess(simProc)
    cleanupProcess(serverProc)
    spawnSync('pkill', ['-f', '[s]im-linux-x64'], { stdio: 'ignore' })
  }
}

main().catch(err => {
  console.error('[E2E] FAILED:', err instanceof Error ? err.message : err)
  process.exit(1)
})
