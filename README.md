# Takyo

**Hands-free crypto Narrative sentiment radar, voice-assisted agent, and OKX V5 Demo trading companion for Even Realities G2 smart glasses.**

Built for **Heads Up: Even Realities Hackathon by TVM Ventures & Daos Hub** — **Track 03 · Exchanges & Stocks**.

- **Live Deployment (Companion WebView + API):** [https://takyo.rezacrown.fun](https://takyo.rezacrown.fun)
- **Health Check:** [https://takyo.rezacrown.fun/health](https://takyo.rezacrown.fun/health)
- **Even Hub Package (`com.rezacrown.takyo`, SDK `0.0.16`):** [releases/takyo.ehpk](./releases/takyo.ehpk) *(also available on [Release `v0.1.0`](https://github.com/Rezacrown/G2-TVM-hackathon/releases/tag/v0.1.0))*

> **Money Safety:** Takyo executes exclusively against **OKX V5 Demo Trading** (unconditional `x-simulated-trading: 1` header, virtual funds only). Zero real funds, zero custody, zero withdrawal endpoints, mandatory on-glasses **Confirm Gate** (`confirmed: true`), server-side `TAKYO_MAX_ORDER_USD` risk cap, and informational sentiment only — **not financial advice**.

---

## Problem & Who It Is For

Active crypto traders constantly switch between news feeds, sector heatmaps, funding dashboards, and mobile exchange apps just to spot which market **Narrative** is rotating and react before the move passes. Looking down at a phone during commutes, meetings, or live market spikes creates friction and costly fat-finger mistakes.

**Who it is for:** Hands-on spot/perp crypto traders (English & Bahasa Indonesia bilingual) who follow sector rotations across 8 crypto Narratives (*AI Agents, TON & L1 including `GRAM`, DePIN, Gaming, DeFi, RWA, Layer 2, Memes*), want glanceable sector + news sentiment directly on their Even G2 glasses, and require strict single-tap hardware confirmation before any trade or alert is placed.

---

## How It Works

### 1. Even G2 Optical HUD (`576 × 288` Monochrome Green, Vertical Layout)

Every screen is pixel-measured with `@evenrealities/pretext` (`≤ 9` lines, `≤ 272px` height, zero emoji, G2 LVGL-verified `█`/`▒` bar glyphs) with spacious vertical spacing so nothing clips or crowds:

1. **Narrative Radar (Root):** Cycles 1–5 **Pinned Narratives** (`Swipe Up/Down`), displaying live OKX Demo SWAP prices vertically (one coin per line with aligned price & 24h delta), 24h average change, funding rate, 0–100 **Sentiment Score** bar, and a 1-line **Driver**. `2x Tap` cleanly exits via `bridge.shutDownPageContainer(1)`.
2. **Select Coin (`1x Tap` from Radar):** Opens a vertical coin picker listing every enabled coin in the active Narrative plus a direct `TRADING SESSION` shortcut (`Swipe Up/Down` picks any coin; `1x Tap` opens Quick Actions for that chosen coin; `2x Tap` returns to Radar).
3. **Quick Actions (`1x Tap` on chosen coin):** Vertical menu for the chosen coin:
   - `LONG $<notional> (SL 3%)`
   - `SHORT $<notional> (SL 3%)`
   - `SET ALERT +/-3%`
   - `TRADING SESSION`
4. **Mandatory Confirm Gate:** Every write action — whether triggered by tap, **Voice Intent**, or **Price Alert Interrupt** — routes through an explicit on-glasses `[1x] CONFIRM` / `[2x] CANCEL` preview (`DEMO ONLY · NOT ADVICE`). Canceling returns 1 level back to Quick Actions preserving the selected coin.
5. **Hold-to-Speak Voice Intent (`Long Press`):** Streams 16 kHz PCM from the G2 microphone (`AudioInputSource.Glasses`), wraps to WAV, transcribes with **Groq Whisper (`whisper-large-v3-turbo`)**, and parses via **native LLM tool calling (`qwen/qwen3.8-27b`, configurable via `GROQ_LLM_MODEL`)** into a Confirm Gate proposal (`propose_open_order`, `propose_close_position`, `propose_add_margin`, `propose_price_alert`, `switch_g2_view`) with deterministic EN/ID fallback.
6. **Price Alert Interrupt:** When an armed live OKX alert triggers (`above`, `below`, or `±%` move), the G2 HUD raises an interrupt banner with `[1x] ACT` (jumps straight to Quick Actions for that coin) or `[2x] DISMISS`.
7. **Trading Session:** Live OKX V5 Demo equity, unrealized PnL, open positions, and a vertical risk menu (`CLOSE 50%`, `CLOSE ALL`, `ADD +$500 MARGIN`) — all routed through Confirm Gate.

### 2. Multi-Page Companion WebView (`shadcn` `neutral` Theme, `430px` Mobile Shell)

Built with a zero-dependency **dual-mode SPA router** (`src/lib/router.ts`) that uses clean History API URLs (`/`, `/market`, `/trade`, `/history`, `/settings`) in browsers and automatically switches to Hash URLs (`#/market`, etc.) inside packaged `.ehpk` WebViews while keeping the Even G2 BLE bridge singleton alive across page changes:

- **Home (`/`):** Jet-black **Live G2 Lens Mirror** synced 1:1 with the glasses HUD (`Swipe Up/Down`, `1x Tap`, `2x Tap` controls), Hold-to-Speak / text **VoiceBar**, and Pinned Narratives snapshot.
- **Market (`/market`):** Pin 1–5 Narratives for G2 rotation, toggle individual coins per Narrative, read localized EN/ID Narrative descriptions, compare **Narrative Sentiment** vs **News Sentiment**, and expand live RSS headlines with per-article sentiment badges.
- **Trade (`/trade`):** Live OKX V5 Demo account equity, open positions with `Close 50%` / `Close 100%` / `+$500 Margin` actions (sent to Confirm Gate), and the **Live Price Alerts** manager (`±%`, `>`, `<`, distance %, acknowledge/delete).
- **History (`/history`):** Real OKX V5 Demo Order History (`orders-history-archive`) — zero synthetic fills; returns honest setup status when keys are unset.
- **Settings (`/settings`):** `English` / `Bahasa Indonesia` switcher, quick-order notional presets (`$100` / `$250` / `$500`) + **Custom USD** (`$10`–`TAKYO_MAX_ORDER_USD`), and live service health/safety telemetry.

---

## Verified 8-Narrative / 32-Symbol Live OKX V5 Demo Catalog

Every symbol below is verified live against **OKX V5 Demo SWAP** (`x-simulated-trading: 1`, `state: live`, `ruleType: normal`):

| # | Narrative | Live OKX Demo USDT-SWAP Pairs |
| --- | --- | --- |
| 1 | **AI Agents** *(pinned default)* | `NEAR`, `KAITO`, `ACT`, `AI16Z` |
| 2 | **TON & L1** *(pinned default)* | `GRAM`, `SOL`, `SUI`, `BTC` |
| 3 | **DePIN** *(pinned default)* | `FIL`, `GRASS`, `LPT`, `THETA` |
| 4 | **Gaming** | `IMX`, `AXS`, `SAND`, `MAGIC` |
| 5 | **DeFi** *(pinned default)* | `AAVE`, `ENA`, `CRV`, `INJ` |
| 6 | **RWA** | `LINK`, `AVAX`, `SYRUP`, `XLM` |
| 7 | **Layer 2** | `ARB`, `OP`, `LINEA`, `ZRO` |
| 8 | **Memes** *(pinned default)* | `DOGE`, `PEPE`, `SHIB`, `BOME` |

---

## Architecture

```mermaid
flowchart LR
    G2["Even G2 Glasses<br/>576x288 HUD + 4-Mic + R1 Ring"] <-->|BLE / SDK 0.0.16| WV["Even App WebView / Browser<br/>430px 5-Page Companion SPA"]
    WV <-->|HTTPS + CORS| SRV["Unified Node 22 Server (Coolify)<br/>Hono /api/* + /health + dist/"]
    SRV <--> OKX["OKX V5 Public & Demo API<br/>x-simulated-trading: 1 (32 SWAPs)"]
    SRV <--> RSS["Live Crypto RSS Feeds<br/>CoinDesk · CoinTelegraph · Decrypt · CryptoSlate"]
    SRV <--> GROQ["Groq Free Tier<br/>Whisper v3 Turbo + Qwen 3.8 Tool Calling"]
```

---

## Quick Start (Local & Even Hub Simulator)

### Prerequisites
- **Node.js `22+`** and **npm `10+`**
- Free API keys (optional for read-only live prices/RSS/alerts; required for Groq Voice/AI & OKX Demo execution) — see **[docs/setup-api-keys.md](./docs/setup-api-keys.md)**

### 1. Install & Configure
```bash
npm install
cp .env.example .env
# Edit .env with your GROQ_API_KEY and OKX_DEMO_* keys (never commit .env!)
```
> **OKX Demo Tip:** In OKX → **Trade → Demo Trading**, make sure Account Mode is set to **Single-currency margin** (Futures) so `USDT-SWAP` isolated orders and `+$500` margin adjustments execute smoothly without OKX error `51010`.

### 2. Run with Even Hub Simulator (Even Hub Quickstart Workflow)
Open 3 terminals:
```bash
# Terminal 1 — Takyo API Backend (:3000)
npm run server

# Terminal 2 — Vite Dev Server (:5173, auto-proxies /api & /health to :3000)
npm run dev

# Terminal 3 — Even Hub Simulator GUI attached to Takyo
npx evenhub-simulator http://localhost:5173
```

### 3. Run Unified Production Server (Single Port `:3000`)
```bash
npm run build
npm run server
# Open http://localhost:3000
```

### 4. Run Tests, Headless Simulator E2E & `.ehpk` Package
```bash
npm run typecheck    # Strict TypeScript check
npm test             # 18 Vitest unit/HTTP/G2 HUD/router tests
npm run test:e2e:sim # Headless Even Hub Simulator E2E (9 G2 screens, 576x288, 0 console errors)
npm run pack         # Builds dist/ pointing to https://takyo.rezacrown.fun and stamps takyo.ehpk
```

---

## Documentation

- **Developer Guide (Setup, Architecture, Testing, Docker & Coolify):** [docs/developer-guide.md](./docs/developer-guide.md)
- **Free API Keys & Coolify Deployment Guide:** [docs/setup-api-keys.md](./docs/setup-api-keys.md)
- **DoraHacks Submission Kit & Demo Video Script:** [docs/dorahacks-submission.md](./docs/dorahacks-submission.md)
- **Domain Glossary:** [GLOSSARY.md](./GLOSSARY.md)
- **ADRs:** [ADR-0001 (OKX V5 Demo & Auth)](./docs/adr/0001-okx-v5-demo-with-server-session.md) · [ADR-0002 (Unified Coolify & Zero-Mock)](./docs/adr/0002-unified-coolify-container-and-zero-mock-policy.md)
- **Specs & Tickets:** [Issue #1 (Parent Spec)](https://github.com/Rezacrown/G2-TVM-hackathon/issues/1) · [#2](https://github.com/Rezacrown/G2-TVM-hackathon/issues/2) · [#3](https://github.com/Rezacrown/G2-TVM-hackathon/issues/3) · [#4](https://github.com/Rezacrown/G2-TVM-hackathon/issues/4) · [#5](https://github.com/Rezacrown/G2-TVM-hackathon/issues/5) · [#6](https://github.com/Rezacrown/G2-TVM-hackathon/issues/6)

---

## Pre-Existing Code & Open-Source Libraries

Built completely from scratch during the **Heads Up** hackathon build week (**Nov 23–29, 2026**). **No product code predates Nov 23, 2026.**

Open-source libraries and public APIs used: `@evenrealities/even_hub_sdk`, `@evenrealities/pretext`, `@evenrealities/evenhub-cli`, `@evenrealities/evenhub-simulator`, React 19, Vite 6, TypeScript 5.7, Tailwind CSS 4, `lucide-react`, `class-variance-authority`, Hono (`hono`, `@hono/node-server`), Vitest, OKX V5 Public & Demo APIs, Groq API, and public crypto RSS feeds (CoinDesk, CoinTelegraph, Decrypt, CryptoSlate).

---

## 5 Concrete API Feature Requests (Even Hub SDK & OKX)

1. **Even Hub SDK — Native Protobuf Non-Zero Enum Sentinels (or Official Event Normalizer):** Because protobuf3 omits zero-valued fields on the wire, `OsEventTypeList.CLICK_EVENT` (`0`) and `currentSelectItemIndex` (`0`) arrive as `undefined` inside event envelopes. Non-zero enum values in SDK v1 or an official `normalizeEvenHubEvent()` helper would eliminate the #1 subtle bug for G2 developers.
2. **Even Hub SDK — Official Font Glyph Metrics & Lint Check in `@evenrealities/pretext` / `evenhub pack`:** Common progress-bar characters such as `░` (`U+2591`) have `advW = 0` in the G2 LVGL firmware font and silently disappear while `█` and `▒` render at `20px`. Exposing a `supportedGlyphs` check would prevent invisible HUD elements before packaging.
3. **Even Hub SDK — Background Wake / Local Notification Hook for Price Alerts:** G2 apps currently rely on foreground WebView polling to trigger on-glasses alerts, which iOS/Android throttle when the phone is locked. A lightweight host-managed push or periodic wake hook with an opt-in HUD interrupt banner would make financial alerts dependable on locked phones.
4. **Even Hub SDK — Built-in `onAudioCaptureStateChanged` + Optional Host VAD End-of-Speech Event:** Raw 16 kHz PCM streaming over BLE works well for hold-to-speak, and optional host-side voice activity detection (VAD) or stop-on-silence would reduce BLE airtime and battery drain for hands-free voice workflows.
5. **OKX V5 Demo API — Demo Account Mode Pre-Flight & Programmatic Demo Balance Reset Endpoint:** Demo traders testing perpetual swaps often encounter `51010` (Spot-only vs Single-currency margin mode) or mainnet-vs-demo instrument differences (`51001`). Exposing a single Demo pre-flight/reset endpoint alongside `x-simulated-trading: 1` would streamline automated testing and developer onboarding.
