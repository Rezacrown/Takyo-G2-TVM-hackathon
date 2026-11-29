# Takyo — DoraHacks Submission Kit

Target Hackathon: **[Heads Up: Even Realities Hackathon by TVM Ventures & Daos Hub](https://dorahacks.io/hackathon/even-realities/detail)**
Deadline: **Nov 29, 2026 · 23:59 Dubai Time (GMT+4) / 11:59 UTC-8**

---

## 1. Ready-to-Paste DoraHacks BUIDL Form Copy

- **Project Name:** `Takyo`
- **Track:** `Track 03 · Exchanges & Stocks` (Core integration: **OKX V5 Public & Demo Trading API**)
- **Tagline:** `Hands-free crypto Narrative sentiment radar, voice-assisted agent & OKX V5 Demo trading companion for Even Realities G2.`
- **GitHub Repository:** `https://github.com/Rezacrown/G2-TVM-hackathon` *(make sure repo visibility is set to **PUBLIC** before submitting!)*
- **Live Demo URL:** `https://takyo.rezacrown.fun`

### Short Description (Problem · Who It's For · How It Works · Track)

> **Problem:** Active crypto traders juggle news feeds, sector heatmaps, funding dashboards, and mobile exchange apps just to spot which market Narrative is rotating and react before the move passes. Looking down at a phone during commutes, desk work, or volatility spikes creates friction and fat-finger errors.
>
> **Who It Is For:** Hands-on crypto spot/perp traders (English & Bahasa Indonesia bilingual) who monitor thematic sector rotations (*AI Agents, TON & L1 including GRAM, DePIN, Gaming, DeFi, RWA, Layer 2, Memes*) and want fast, glanceable intelligence plus strict single-tap hardware confirmation on their glasses.
>
> **How It Works:** Built specifically for **Even Realities G2** (`576 × 288` monochrome green display, 4-mic array, touch/R1 ring), **Takyo** delivers a clean read-and-write trading loop:
> 1. **Glanceable Narrative Radar:** Swipe through 1–5 Pinned Narratives with live OKX Demo SWAP prices, 24h deltas, funding rate, 0–100 Sentiment Score bar (`█`/`▒`), and a 1-line Driver synthesized from live OKX metrics + 4 live crypto RSS feeds.
> 2. **Vertical Select Coin → Quick Actions:** `1x Tap` picks any coin inside the Narrative vertically, then `1x Tap` chooses `LONG` / `SHORT` (with auto 3% SL), `SET ALERT +/-3%`, or `TRADING SESSION`.
> 3. **Voice Intent Agent:** Long-press to speak into the G2 mic (16 kHz PCM → Groq Whisper `whisper-large-v3-turbo` → `qwen/qwen3.8-27b` native tool calling with bilingual EN/ID fallback) to propose orders, partial closes, `+$500` margin top-ups, or live price alerts.
> 4. **Mandatory Confirm Gate & Money Safety:** Every write action—whether by tap, voice, or triggered Price Alert interrupt—routes through an explicit on-glasses `[1x] CONFIRM` / `[2x] CANCEL` gate and executes strictly on **OKX V5 Demo Trading** (`x-simulated-trading: 1`, virtual funds only, server-enforced `$1,000` order cap, zero custody, zero mock fills, not financial advice).
> 5. **5-Page Companion WebView:** Curate Pinned Narratives & tokens (`/market`), manage open positions & live alerts (`/trade`), inspect real OKX Demo Order History (`/history`), and configure EN/ID language & custom USD sizing (`/settings`), synced with a Live G2 Lens Mirror (`/`).
>
> **Track:** **Track 03 · Exchanges & Stocks** (live OKX V5 Public & Demo Trading across 32 verified USDT-SWAP pairs including `GRAM`).

### Optional: 5 API Feature Requests (Copy Directly into DoraHacks)

1. **Even Hub SDK — Non-Zero Protobuf Enum Sentinels / Official Event Normalizer:** Protobuf3 omits zero-valued fields on the wire, causing `CLICK_EVENT` (`0`) and `currentSelectItemIndex` (`0`) to arrive as `undefined`. Non-zero enum values or a built-in `normalizeEvenHubEvent()` helper would remove the #1 subtle G2 bug.
2. **Even Hub SDK — Official G2 Font Glyph Lint in `@evenrealities/pretext` / `evenhub pack`:** Characters like `░` (`U+2591`) have `advW = 0` in G2 LVGL firmware and render invisibly while `█`/`▒` work at `20px`. A build-time glyph check would catch invisible HUD glyphs before packaging.
3. **Even Hub SDK — Background Wake / Local Notification Hook:** Financial price alerts currently rely on foreground WebView polling, which mobile OSes throttle on locked screens. An opt-in background wake callback + HUD interrupt banner would make real-time alerts dependable.
4. **Even Hub SDK — `onAudioCaptureStateChanged` + Optional Host VAD End-of-Speech:** Adding optional host-side voice activity detection (VAD) for 16 kHz PCM mic streaming would cut BLE airtime and make hands-free voice actions snappier.
5. **OKX V5 Demo API — Demo Account Mode Pre-Flight & Programmatic Balance Reset:** A single Demo endpoint to check/switch `Single-currency margin` mode (`51010`) and reset simulated balances would dramatically streamline automated testing and onboarding.

---

## 2. 2.5-Minute Demo Video Script (Simulator + Companion WebView)

Keep the recording **under 3 minutes** (target **2:20–2:45**), showing the Even Hub Simulator window (`576×288` G2 HUD + WebView side-by-side) with live OKX Demo & Groq keys active:

- **0:00–0:20 · Hook & Problem:** Open Takyo in Even Hub Simulator. Show the clean vertical **Narrative Radar** on the G2 lens (`AI Agents`, live OKX prices, sentiment bar, 1-line driver). Explain: *"Track 03 — Takyo turns Even G2 into a hands-free crypto Narrative radar and OKX V5 Demo trading companion, with zero mock data."*
- **0:20–0:55 · Read & Write Flow on G2 (`Swipe` → `Select Coin` → `Confirm Gate`):**
  1. `Swipe Down/Up` across Pinned Narratives (`AI Agents` → `TON & L1` with `GRAM` → back to `AI Agents`).
  2. `1x Tap` to enter **Select Coin**, `Swipe Down` to highlight **`KAITO`**, `1x Tap` to open vertical **Quick Actions**.
  3. `1x Tap` on **`LONG $250 (SL 3%)`** → lands on **Confirm Gate (`DEMO ONLY · NOT ADVICE`)**.
  4. `1x Tap` **`CONFIRM`** → executes live against OKX V5 Demo (`x-simulated-trading: 1`) and displays real `FILLED #<ordId>`.
- **0:55–1:30 · Trading Session & Risk Action (`Close 50%` / `Add +$500 Margin`):**
  1. Tap through to **Trading Session** showing live OKX Demo equity, unrealized PnL, and the newly opened position.
  2. `1x Tap` to open the vertical risk menu (`CLOSE 50%`, `CLOSE ALL`, `ADD +$500 MARGIN`), select **`ADD +$500 MARGIN`** (or `CLOSE 50%`), confirm on **Confirm Gate**, and show live update.
- **1:30–2:05 · Voice Intent Agent & Live Price Alert Interrupt:**
  1. Use Voice (G2 Hold-to-Speak or VoiceBar) with a short phrase (e.g., `"Long SOL 150"` or `"Alert SOL above ..."`). Show Groq Whisper + `qwen/qwen3.8-27b` native tool calling routing straight to **Confirm Gate** (never bypassing confirmation!).
  2. Show armed **Live Price Alert** on `/trade` and how triggered alerts interrupt the G2 HUD with `[1x] ACT` / `[2x] DISMISS`.
- **2:05–2:35 · Companion WebView & Money Safety Wrap-up:**
  1. Briefly click through `/market` (Pin Narratives + toggle coins + live RSS news sentiment), `/history` (real OKX Demo Order History showing the order just filled!), and `/settings` (EN/ID bilingual + Custom USD notional + Live health status).
  2. Close with: *"Live on Coolify, packaged as `takyo.ehpk` for SDK `0.0.16`, 100% live OKX Demo & RSS data, zero real funds at risk."*

---

## 3. Final Pre-Submission Checklist

- [ ] **GitHub Repository Visibility = PUBLIC** (`Settings → Danger Zone → Change visibility → Make public` on `Rezacrown/G2-TVM-hackathon`)
- [ ] **Redeploy Coolify** (`https://takyo.rezacrown.fun`) from latest `main` commit so live URL matches the latest vertical G2 HUD + multi-page SPA
- [ ] **Record & Upload Demo Video (≤ 3 minutes)** (YouTube unlisted/public or Loom) running in Even Hub Simulator or on G2 glasses
- [ ] **Attach/Keep Packaged `takyo.ehpk` (Optional Bonus):** Built via `npm run pack` (`187 KB`, SDK `0.0.16`, whitelisted to `https://takyo.rezacrown.fun`)
- [ ] **Submit on DoraHacks** before **Nov 29, 2026 · 23:59 Dubai Time (GMT+4)** (`https://dorahacks.io/hackathon/even-realities/detail`)
