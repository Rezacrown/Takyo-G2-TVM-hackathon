# Takyo — Agent Guide

**Takyo** (`com.rezacrown.takyo`) is a hands-free crypto Narrative sentiment radar and OKX V5 Demo trading companion for Even Realities G2 smart glasses (Track 03 · Exchanges & Stocks).

## Context pointers

- **Spec & task graph**: Read parent spec `#1` and child tickets `#2`–`#6` via `gh issue view <n> --comments` before starting any implementation slice.
- **Companion UI design**: Inspect `docs/design/webview-reference.png` whenever building or modifying companion WebView screens (`shadcn` `neutral` preset, unified centered `430px` mobile-width shell across mobile and desktop with 5 bottom pill tabs: `Home`, `Market`, `Trade`, `History`, `Settings`).
- **API credentials & Coolify deploy**: Consult `docs/setup-api-keys.md` when configuring `.env`, OKX Demo, Groq, or Docker/Coolify settings.
- **Even G2 hardware, SDK `0.0.16` & hackathon rules**: Consult `docs/research/even-realities-g2-hackathon.md` when working with containers, audio PCM, `app.json`, `.ehpk` packaging, or submission requirements.

## Non-negotiable invariants

- **Zero mock data & demo-only safety**: Source all prices, funding rates, positions, Order History, and news from live OKX V5 and public RSS APIs. Attach `x-simulated-trading: 1` to every private OKX request, enforce `TAKYO_MAX_ORDER_USD`, and require explicit `confirmed: true` from the on-glasses `Confirm Gate` before executing any write. When credentials are unset, return an honest configuration status rather than synthetic fills.
- **Voice tool-calling boundary**: Route `Voice Intent` proposals from Groq Whisper + native LLM tool calling straight to the on-glasses `Confirm Gate`; execute writes only after an explicit single-tap confirmation.
- **Even Hub SDK `0.0.16` gotchas**:
  - Import `@evenrealities/even_hub_sdk` first in the frontend entrypoint to prevent `shadow-timers` ID collisions.
  - Resolve `OsEventTypeList.CLICK_EVENT` (`0`) and `currentSelectItemIndex` (`0`) strictly inside non-null envelope checks (protobuf omits zero values on the wire); check `DOUBLE_CLICK_EVENT` before `CLICK_EVENT`.
  - Call `bridge.shutDownPageContainer(1)` on root-page double-tap and serialize all bridge render/storage calls.
  - Persist state via `bridge.setLocalStorage` (`setBackgroundState` does not exist in `0.0.16`); tear down mic/listeners on `SYSTEM_EXIT_EVENT` / `ABNORMAL_EXIT_EVENT`, not `FOREGROUND_EXIT_EVENT`.
  - Declare exact full origins (`https://takyo.rezacrown.fun`, no wildcards) in `app.json` `network.whitelist`, return matching CORS + `OPTIONS 204` headers from the backend, keep `name` (`Takyo`) free of `"Even"` and `"Telegram"`, and keep all API keys server-side.
- **Headless simulator gate**: Verify G2 HUD changes on this Linux VM with Vite + `xvfb-run -a evenhub-simulator http://127.0.0.1:5173 --automation-port 9898` using `GET /api/screenshot/glasses` (RGBA `576×288`), `POST /api/input`, and zero errors in `GET /api/console`.

## Agent skills

### Issue tracker

Issues and specs are tracked in GitHub Issues (`Rezacrown/G2-TVM-hackathon`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five canonical triage roles (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.
