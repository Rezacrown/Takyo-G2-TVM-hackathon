# Takyo

**Hands-free crypto Narrative sentiment radar, voice-assisted agent, and OKX V5 Demo trading companion for Even Realities G2 smart glasses.**

Built for **Heads Up: Even Realities Hackathon by TVM Ventures & Daos Hub** — **Track 03 · Exchanges & Stocks**.

> **Money Safety:** Takyo executes exclusively against **OKX V5 Demo Trading** (unconditional `x-simulated-trading: 1` header, virtual funds only). Zero real funds, zero custody, zero withdrawal endpoints, mandatory on-glasses **Confirm Gate** (`confirmed: true`), configurable server-side `TAKYO_MAX_ORDER_USD` guardrail, and informational sentiment only — **not financial advice**.

---

## Problem & Target Persona

Active crypto traders constantly bounce across news feeds, sector heatmaps, funding dashboards, and mobile exchange apps just to spot which market **Narrative** is rotating and react before the move passes. Looking down at a phone during commutes, desk work, or live market spikes introduces friction and fat-finger mistakes.

**Target Persona:** Hands-on spot/perp crypto traders (EN/ID bilingual) who track narrative rotations across sectors (*AI Agents, TON & L1 including `GRAM`, DePIN, Gaming, DeFi, RWA, Layer 2, Memes*), want glanceable sector + news sentiment on their glasses, and demand strict single-tap hardware confirmation before any order is sent.

---

## What Takyo Delivers

### 1. Even G2 Optical HUD (`576 × 288` Monochrome Green)
- **Narrative Radar (Root):** Cycle through 1–5 **Pinned Narratives** (`Swipe Up/Down`), seeing live OKX SWAP prices, 24h deltas, funding rate, 0–100 **Sentiment Score** rendered with G2-verified LVGL solid/hatched bar glyphs (`█`/`▒`), and a 1-line **Driver**.
- **Quick Actions (`1x Tap`):** Open Long/Short on the lead token (`defaultNotionalUsd`), arm a live `±3%` **Price Alert**, or open **Trading Session**.
- **Mandatory Confirm Gate:** Every write action — whether triggered by tap, **Voice Intent**, or **Price Alert Interrupt** — routes through an explicit on-glasses `[1x] CONFIRM` / `[2x] CANCEL` screen.
- **Hold-to-Speak Voice Intent (`Long Press`):** Captures 16 kHz PCM from the G2 4-mic array (`AudioInputSource.Glasses`), wraps to WAV, transcribes with **Groq Whisper (`whisper-large-v3-turbo`)**, and parses via **native LLM tool calling (`qwen/qwen3.8-27b`, configurable via `GROQ_LLM_MODEL`)** into a safe Confirm Gate proposal (`propose_open_order`, `propose_close_position`, `propose_add_margin`, `propose_price_alert`, `switch_g2_view`) with deterministic EN/ID fallback.
- **Price Alert Interrupt:** When an armed live OKX price alert triggers (`above`, `below`, or `±%` move), the G2 HUD surfaces an interrupt banner with `[1x] ACT` (jumps straight into **Quick Actions** for the triggered token) or `[2x] DISMISS`.
- **Trading Session:** Live OKX V5 Demo open positions, unrealized PnL, margin ratio, and 1-tap `Close 50%` / `Close 100%` / `Add Margin +$500` (all gated by Confirm Gate).

### 2. Companion WebView (`shadcn` `neutral` Theme, Unified `430px` Mobile Shell)
Consistent centered mobile-width shell across both Even App WebView and desktop browsers, with 5 bottom pill tabs:
- **Home:** Jet-black `2:1` **Live G2 Lens Mirror** with interactive gesture simulator controls (`Up`, `Down`, `1x Tap`, `2x Tap`), Hold-to-Speak / text **VoiceBar**, and live Pinned Narratives snapshot.
- **Market:** Curate 1–5 **Pinned Narratives** and per-token G2 visibility toggles across all 8 sectors (32 live OKX Demo SWAP symbols incl. `GRAM`), read localized EN/ID Narrative descriptions, compare **Narrative Sentiment** vs **News Sentiment**, and expand live RSS headlines with per-article sentiment badges.
- **Trade:** Live OKX V5 Demo account equity, open positions with `Close 50%` / `Close 100%` / `+$500 Margin` triggers (routed to Confirm Gate), and full **Live Price Alerts** manager (`±%`, `>`, `<`, distance %, acknowledge/delete).
- **History:** Real OKX V5 Demo Order History (`orders-history-archive`) with honest setup status when Demo keys are unset.
- **Settings:** `English` / `Bahasa Indonesia` language selector, preset (`$100`/`$250`/`$500`) + **Custom USD** quick-order notional (`$10`–`TAKYO_MAX_ORDER_USD`), and live service health/safety status.

---

## Architecture

```mermaid
flowchart LR
    G2["Even G2 Glasses<br/>576x288 HUD + 4-Mic + R1 Ring"] <-->|BLE / SDK 0.0.16| WV["Even App WebView / Browser<br/>430px 5-Tab shadcn Companion"]
    WV <-->|HTTPS + CORS| SRV["Unified Node 22 Server (Coolify)<br/>Hono /api/* + /health + dist/"]
    SRV <--> OKX["OKX V5 Public & Demo API<br/>Live SWAP Tickers, Funding, Demo Orders"]
    SRV <--> RSS["Live Crypto RSS Feeds<br/>CoinDesk · CoinTelegraph · Decrypt · CryptoSlate"]
    SRV <--> GROQ["Groq Free Tier<br/>Whisper v3 Turbo + Native Tool Calling"]
```

---

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables (optional for live read-only prices, RSS & alerts; required for Groq Voice/AI & OKX Demo execution):**
   ```bash
   cp .env.example .env
   ```
   Follow **[docs/setup-api-keys.md](./docs/setup-api-keys.md)** to obtain free `GROQ_API_KEY` and `OKX_DEMO_*` keys (zero credit card, zero KYC, zero real funds).
3. **Run unified server (frontend + API on port `3000`):**
   ```bash
   npm run build
   npm run server
   ```
   Open `http://localhost:3000`. For full developer workflows (dev hot-reload, tests, headless simulator E2E, Docker & Coolify deployment), see **[docs/developer-guide.md](./docs/developer-guide.md)**.
4. **Verify tests, headless Even Hub Simulator E2E & `.ehpk` package:**
   ```bash
   npm test
   npm run test:e2e:sim
   npm run pack
   ```

---

## Track 03 Fit & Documentation

- **Track 03 · Exchanges & Stocks:** Uses live **OKX V5 Public & Demo Trading** APIs across 8 crypto Narratives (31 USDT-SWAP instruments including `GRAM` in TON & L1), combining real-time exchange prices, funding rates, live crypto RSS news sentiment, hands-free voice proposals, live price alerts, and Demo position management.
- **Developer Guide:** [docs/developer-guide.md](./docs/developer-guide.md)
- **API Keys & Coolify Setup:** [docs/setup-api-keys.md](./docs/setup-api-keys.md)
- **Domain Glossary:** [GLOSSARY.md](./GLOSSARY.md)
- **ADRs:** [ADR-0001 (OKX V5 Demo & Auth)](./docs/adr/0001-okx-v5-demo-with-server-session.md) · [ADR-0002 (Unified Coolify & Zero-Mock)](./docs/adr/0002-unified-coolify-container-and-zero-mock-policy.md)
- **Specs & Tickets:** [Issue #1 (Parent Spec)](https://github.com/Rezacrown/G2-TVM-hackathon/issues/1) · [#2](https://github.com/Rezacrown/G2-TVM-hackathon/issues/2) · [#3](https://github.com/Rezacrown/G2-TVM-hackathon/issues/3) · [#4](https://github.com/Rezacrown/G2-TVM-hackathon/issues/4) · [#5](https://github.com/Rezacrown/G2-TVM-hackathon/issues/5) · [#6](https://github.com/Rezacrown/G2-TVM-hackathon/issues/6)

---

## Pre-Existing Code & Open-Source Libraries

Built completely from scratch during the **Heads Up** hackathon build week (**Nov 23–29, 2026**). **No product code predates Nov 23, 2026.**

Open-source libraries and public services used: `@evenrealities/even_hub_sdk`, `@evenrealities/pretext`, `@evenrealities/evenhub-cli`, `@evenrealities/evenhub-simulator`, React 19, Vite 6, TypeScript 5.7, Tailwind CSS 4, `lucide-react`, `class-variance-authority`, Hono (`hono`, `@hono/node-server`), Vitest, OKX V5 Public & Demo APIs, Groq API, and public RSS feeds (CoinDesk, CoinTelegraph, Decrypt, CryptoSlate).

---

## 5 Concrete API Feature Requests (Even Hub SDK & OKX)

1. **Even Hub SDK — Native Protobuf Non-Zero Enum Sentinels (or TypeScript Normalizer):** Because protobuf3 omits zero-valued fields on the wire, `OsEventTypeList.CLICK_EVENT` (`0`) and `currentSelectItemIndex` (`0`) arrive as `undefined` inside event envelopes. Providing either non-zero enum values in SDK v1 or an official typed helper (`normalizeEvenHubEvent`) would eliminate the #1 subtle bug for G2 developers.
2. **Even Hub SDK — Official Font Glyph Metrics & Fallback Table in `@evenrealities/pretext`:** Common progress-bar characters such as `░` (`U+2591`) currently have `advW = 0` in the G2 LVGL firmware font and silently disappear on hardware/simulator while `█` and `▒` render at `20px`. Exposing a `supportedGlyphs` check or lint utility in `evenhub pack` would prevent invisible HUD elements before packaging.
3. **Even Hub SDK — Background Wake / Local Notification Hook for Price Alerts:** Today, G2 apps rely on foreground WebView polling to trigger on-glasses alerts, which Android/iOS can throttle when the phone is locked. A lightweight host-managed push or periodic background wake callback with an opt-in HUD interrupt banner would make financial alerts truly dependable on locked phones.
4. **Even Hub SDK — Built-in `onAudioCaptureStateChanged` + VAD End-of-Speech Event:** Streaming raw 16 kHz PCM chunks over BLE works well for hold-to-speak, but adding optional host-side voice activity detection (VAD) or automatic stop-on-silence would reduce BLE airtime and battery drain for hands-free voice workflows.
5. **OKX V5 Demo API — First-Class Demo Account Reset & Isolated Margin Pre-Flight Endpoint:** Demo traders testing leveraged perp workflows occasionally hit margin mode mismatches (`cross` vs `isolated`) or depleted virtual balances. Exposing an API endpoint to inspect/toggle Demo account mode and reset simulated USDT balances (in addition to the web UI) would dramatically streamline automated testing and hackathon demos.
