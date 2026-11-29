# Takyo — Developer Guide

Panduan teknis untuk developer yang ingin menjalankan, menguji, membungkus `.ehpk`, atau men-deploy **Takyo** (`com.rezacrown.takyo`) secara lokal maupun di **Coolify**.

---

## 1. Prasyarat (Prerequisites)

- **Node.js `22+`** (wajib untuk native `process.loadEnvFile` dan `fetch`/`FormData` bawaan)
- **npm `10+`**
- **Docker** *(opsional, untuk verifikasi build image & deploy Coolify)*
- **Linux headless simulator (opsional, khusus Ubuntu/Debian):**
  ```bash
  sudo apt-get update && sudo apt-get install -y xvfb libwebkit2gtk-4.1-0
  ```

---

## 2. Clone & Konfigurasi `.env` (Keamanan Secret)

1. Install dependensi:
   ```bash
   npm install
   ```
2. Salin template environment variable ke file `.env` lokal:
   ```bash
   cp .env.example .env
   ```
3. Isi API key gratis (tanpa kartu kredit & tanpa KYC) sesuai panduan lengkap di [docs/setup-api-keys.md](./setup-api-keys.md):
   - `GROQ_API_KEY` — untuk Voice STT (`whisper-large-v3-turbo`), Native LLM Tool Calling (`qwen/qwen3.8-27b`, bisa diubah lewat `GROQ_LLM_MODEL`), dan ringkasan sentimen narasi.
   - `OKX_DEMO_API_KEY`, `OKX_DEMO_SECRET_KEY`, `OKX_DEMO_PASSPHRASE` — untuk eksekusi order, posisi live, Add Margin, dan Order History di **OKX V5 Demo Trading** (`x-simulated-trading: 1`).
   - `TAKYO_MAX_ORDER_USD` — batas maksimum nominal per order (default `1000`).

> **Keamanan Git:** File `.env` sudah masuk di `.gitignore` dan `.dockerignore`. **Jangan pernah** men-commit `.env` atau menaruh API key ke `src/`, `app.json`, atau `.env.example`.

### Tanpa API Key (Read-Only Live Mode)
Tanpa mengisi key apa pun di `.env`, Takyo tetap berjalan 100% live menggunakan:
- **OKX V5 Public & Demo API** (harga & funding rate live untuk **8 Narasi / 32 simbol OKX V5 Demo USDT-SWAP terverifikasi**, termasuk `GRAM`, dengan header `x-simulated-trading: 1`)
- **4 Live Crypto RSS Feeds** (CoinDesk, CoinTelegraph, Decrypt, CryptoSlate)
- **Deterministic Sentiment & Bilingual Voice Fallback** (EN/ID)
- **Live Price Alerts Engine** (`±%`, `>`, `<`)
- Endpoint private OKX (`/api/session`, `/api/history`, `/api/trade/execute`) akan mengembalikan status jujur bahwa kredensial OKX Demo belum dikonfigurasi (tanpa mock data).

> **Catatan OKX Demo Account Mode:** Pastikan akun Demo Trading OKX memakai mode **Single-currency margin** (Futures) agar eksekusi order `USDT-SWAP` isolated dan aksi `Add +$500 Margin` tidak ditolak dengan error `51010`.

---

## 3. Menjalankan Secara Lokal

### A. Mode Unified (Rekomendasi — Frontend + Backend di 1 Port `3000`)
Server otomatis memuat `.env` dari root repo:
```bash
npm run build
npm run server
```
Lalu buka `http://localhost:3000` di browser.

### B. Mode Development + Even Hub Simulator (Sesuai Even Hub Quickstart)
Terminal 1 — Backend API (`http://127.0.0.1:3000`):
```bash
npm run server
# atau `npm run dev:server` untuk auto-restart saat ubah file server/
```
Terminal 2 — Vite Dev Server (`http://127.0.0.1:5173`, auto-proxy `/api/*` & `/health` ke `:3000`):
```bash
npm run dev
```
Terminal 3 — Even Hub Simulator (GUI desktop):
```bash
npx evenhub-simulator http://localhost:5173
# atau `npm run simulate`
```
*(Opsional untuk uji langsung di kacamata Even G2 via Wi-Fi LAN: `npx evenhub qr --url "http://<LAN-IP>:5173"`)*

---

## 4. Menjalankan Semua Pengujian & Gate Verifikasi

| Perintah | Deskripsi |
| --- | --- |
| `npm run typecheck` | Strict TypeScript check (`tsc --noEmit`) |
| `npm test` | 18 unit & HTTP seam tests via Vitest (`tests/backend-http.test.ts`, `tests/backend-alerts-voice.test.ts`, `tests/g2-hud.test.ts`, `tests/router.test.ts`) |
| `npm run build` | Typecheck + produksi Vite bundle (`dist/`) |
| `npm run build:server` | Bundle server Node.js produksi (`dist-server/index.mjs`) |
| `npm run test:e2e:sim` | Automated Headless Even Hub Simulator E2E gate (9 layar G2 vertikal `576×288`: Radar → Select Coin → Quick Actions → Confirm Gate → Trading Session, pixel diff + `0` console errors) |
| `npm run pack` | Build `dist/` (menunjuk ke `https://takyo.rezacrown.fun`) + kemas paket Even Hub `takyo.ehpk` (`SDK 0.0.16`, `min_app_version 2.2.10`) |

---

## 5. Arsitektur Ringkas

```text
├── app.json                         # Even Hub manifest (com.rezacrown.takyo, g2-microphone + exact origin whitelist)
├── Dockerfile                       # Multi-stage Node 22 Alpine image (PORT=3000, HEALTHCHECK /health)
├── server/
│   ├── index.ts                     # Node 22 entrypoint (auto-loads local .env, binds 0.0.0.0:PORT)
│   ├── app.ts                       # Hono API + CORS + SPA static server for dist/
│   ├── okx-public.ts                # Live OKX V5 Demo SWAP tickers, funding & instruments (x-simulated-trading: 1)
│   ├── okx-demo.ts                  # OKX V5 Demo orchestrator (uses server/okx/{types,sizing,signer,validator}.ts)
│   ├── rss-feeds.ts                 # Live 4-source RSS fetcher & keyword/sentiment scorer (5-min cache)
│   ├── sentiment.ts                 # Groq qwen/qwen3.8-27b scorer + sentiment-deterministic.ts fallback
│   ├── voice-intent.ts              # Voice Intent orchestrator (uses server/voice/{wav,tools-schema,deterministic-parser,proposal-builder}.ts)
│   ├── alerts-store.ts              # Live Price Alerts store & evaluator (above / below / move_pct)
│   └── radar-service.ts             # Orchestrates live OKX + RSS + Sentiment + triggered alerts
├── src/
│   ├── main.tsx                     # Imports @evenrealities/even_hub_sdk FIRST (prevents shadow-timers collision)
│   ├── App.tsx                      # Lean 430px multi-page SPA shell (Home, Market, Trade, History, Settings)
│   ├── lib/router.ts                # Dual-mode SPA router (History API on HTTP/HTTPS + Hash fallback in .ehpk)
│   ├── hooks/                       # useTakyoApp.ts & useTakyoPreferences.ts reactive orchestrators
│   ├── pages/                       # HomePage, MarketPage, TradePage, HistoryPage, SettingsPage
│   ├── components/                  # G2LensMirror, VoiceBar, NarrativeCard, home/*, trade/*, settings/*, ui/*
│   ├── g2/                          # bridge-controller, events, renderer, format, state-machine/{types,selectors,proposals,reducer,reducers-trading}
│   └── shared/                      # Verified 8-narrative / 32 live OKX Demo SWAP catalog (incl. GRAM) & types
├── scripts/e2e-simulator.mjs        # Automated headless simulator verification script
└── tests/                           # Vitest backend, G2 HUD, and dual-mode SPA router tests
```

---

## 6. Invarian Keamanan & SDK (Wajib Dijaga)

1. **Zero Mock Data & Demo-Only Safety:**
   - Semua harga, funding rate, posisi, Order History, dan berita berasal dari live API.
   - Setiap request private OKX selalu menyertakan header `x-simulated-trading: 1`.
   - `POST /api/trade/execute` **wajib** menerima `confirmed: true` dari on-glasses **Confirm Gate** dan memeriksa batas `TAKYO_MAX_ORDER_USD`.
   - `POST /api/voice/intent` hanya menghasilkan **proposal** ke Confirm Gate — tidak pernah mengeksekusi order langsung.
2. **Even Hub SDK `0.0.16` Gotchas:**
   - `@evenrealities/even_hub_sdk` wajib jadi import pertama di `src/main.tsx`.
   - Event `CLICK_EVENT` (`0`) dan `currentSelectItemIndex` (`0`) dicek di dalam envelope non-null (protobuf meng-omit nilai `0`); selalu cek `DOUBLE_CLICK_EVENT` sebelum `CLICK_EVENT`.
   - Double-tap di layar root memanggil `bridge.shutDownPageContainer(1)`.
   - Persistensi menggunakan `bridge.setLocalStorage` (debounced 250ms) + mirror ke `window.localStorage`.
   - Teardown mic & listener hanya pada `SYSTEM_EXIT_EVENT` / `ABNORMAL_EXIT_EVENT` (bukan `FOREGROUND_EXIT_EVENT`).
   - Font G2 firmware tidak menggambar `░` (`U+2591`, `advW = 0`) — gunakan `█` dan `▒`.

---

## 7. Build Docker & Deploy ke Coolify

### Verifikasi Docker Lokal
```bash
docker build -t takyo:local .
docker run -d --rm --name takyo-test -p 3000:3000 --env-file .env takyo:local
curl -s http://127.0.0.1:3000/health
docker stop takyo-test
```

### Deploy ke Coolify
1. Buat resource baru di Coolify dari repo GitHub `Rezacrown/G2-TVM-hackathon` (branch `main`, Build Pack: **Dockerfile**).
2. Expose port `3000`, pasang domain HTTPS `https://takyo.rezacrown.fun`, dan aktifkan Healthcheck ke `/health`.
3. Isi Environment Variables (`GROQ_API_KEY`, `OKX_DEMO_API_KEY`, `OKX_DEMO_SECRET_KEY`, `OKX_DEMO_PASSPHRASE`, opsional `TAKYO_MAX_ORDER_USD`).
4. Klik **Deploy**. Setelah live, paket `takyo.ehpk` (hasil `npm run pack`) otomatis terhubung ke `https://takyo.rezacrown.fun` sesuai whitelist di `app.json`.
