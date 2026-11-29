# Takyo

**Hands-free crypto Narrative sentiment radar & OKX V5 Demo trading companion for Even Realities G2 smart glasses.**

Built for **Heads Up: Even Realities Hackathon by TVM Ventures & Daos Hub** — **Track 03 · Exchanges & Stocks**.

> **Money Safety:** Takyo executes exclusively against **OKX V5 Demo Trading** (`x-simulated-trading: 1`, virtual funds only). Zero real funds, zero custody, zero withdrawal endpoints, and informational sentiment only — **not financial advice**.

---

## Overview

Active crypto traders constantly switch between news feeds, price charts, funding monitors, and exchanges just to see which market **Narrative** is heating up and react before the move passes. **Takyo** condenses that entire loop into two tightly linked surfaces:

1. **Even G2 Optical HUD (`576 × 288` monochrome green):** Glance through up to 5 **Pinned Narratives** (from an 8-sector live catalog: *AI Agents, TON & L1 with `GRAM`, DePIN, Gaming, DeFi, RWA, Layer 2, Memes*), seeing live OKX prices, funding rates, a 0–100 **Sentiment Score**, and a 1-line **Driver** — then act in seconds via **1-Tap Quick Actions** or **Hold-to-Speak Voice Intent** (Groq Whisper + native LLM tool calling), always gated by a mandatory on-glasses **Confirm Gate**.
2. **Companion WebView (`shadcn` `neutral` theme):** Unified centered mobile-width (`430px`) shell across mobile WebView and desktop browsers with 5 bottom pill tabs (`Home`, `Market`, `Trade`, `History`, `Settings`) featuring a **Live G2 Lens Mirror**, Narrative descriptions + Narrative/News sentiment, coin curation for G2, expandable live RSS headlines, `EN`/`ID` language selector, preset + custom USD quick-order notional, live **Trading Session** positions, real **Order History**, and **Price Alerts**.

```mermaid
flowchart LR
    G2["Even G2 Glasses<br/>576x288 HUD + 4-Mic + R1 Ring"] <-->|BLE| WV["Even App WebView / Browser<br/>Responsive shadcn Companion"]
    WV <-->|HTTPS + CORS| SRV["Unified Node Server (Coolify)<br/>/api/* + /health + dist/"]
    SRV <--> OKX["OKX V5 Public & Demo API<br/>Live SWAP Prices, Funding, Demo Orders"]
    SRV <--> RSS["Live Crypto RSS Feeds<br/>CoinDesk · CoinTelegraph · Decrypt · CryptoSlate"]
    SRV <--> GROQ["Groq Free Tier<br/>Whisper v3 Turbo + LLM Tool Calling"]
```

---

## Documentation & Planning

- **Spec & Implementation Tickets:** [Issue #1 (Parent Spec)](https://github.com/Rezacrown/G2-TVM-hackathon/issues/1) · [#2 Ticket 1](https://github.com/Rezacrown/G2-TVM-hackathon/issues/2) · [#3 Ticket 2](https://github.com/Rezacrown/G2-TVM-hackathon/issues/3) · [#4 Ticket 3](https://github.com/Rezacrown/G2-TVM-hackathon/issues/4) · [#5 Ticket 4](https://github.com/Rezacrown/G2-TVM-hackathon/issues/5) · [#6 Ticket 5](https://github.com/Rezacrown/G2-TVM-hackathon/issues/6)
- **Domain Glossary:** [GLOSSARY.md](./GLOSSARY.md)
- **Architecture Decisions:** [ADR-0001 (OKX V5 Demo & Auth)](./docs/adr/0001-okx-v5-demo-with-server-session.md) · [ADR-0002 (Unified Coolify & Zero-Mock)](./docs/adr/0002-unified-coolify-container-and-zero-mock-policy.md)
- **API Keys & Coolify Setup Guide:** [docs/setup-api-keys.md](./docs/setup-api-keys.md)
- **Companion UI Design Reference:** [docs/design/webview-reference.png](./docs/design/webview-reference.png)
- **Hackathon & SDK Research Notes:** [docs/research/even-realities-g2-hackathon.md](./docs/research/even-realities-g2-hackathon.md)

---

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables (optional for Read-only live prices & RSS; required for Groq Voice/AI & OKX Demo writes):**
   Follow [docs/setup-api-keys.md](./docs/setup-api-keys.md) to obtain free `GROQ_API_KEY` and `OKX_DEMO_*` keys (zero KYC, zero real money).
3. **Run local dev server & Even Hub Simulator:**
   ```bash
   npm run dev
   ```
   In a second terminal:
   ```bash
   npm run simulate
   ```
4. **Build & package `.ehpk`:**
   ```bash
   npm run build
   npm run pack
   ```

---

## Pre-Existing Code & Open-Source Libraries

Built from scratch during the **Heads Up** hackathon build week (**Nov 23–29, 2026**). No product code predates Nov 23, 2026. Open-source packages and public APIs used include `@evenrealities/even_hub_sdk`, `@evenrealities/pretext`, `@evenrealities/evenhub-cli`, `@evenrealities/evenhub-simulator`, Vite, TypeScript, React, Tailwind CSS, shadcn/ui, OKX V5 Public & Demo APIs, Groq API, and public crypto RSS feeds.
