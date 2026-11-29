# NarraPulse (Even Realities G2 Scaffold)

Minimal starter for our **Heads Up: Even Realities Hackathon** (Track 03 · Exchanges & Stocks) app, built on Vite + TypeScript + `@evenrealities/even_hub_sdk@0.0.16`.

## Quick Start

```bash
npm install
npm run dev
```

In a second terminal, launch the Even Hub Simulator:

```bash
npm run simulate
```

## Build & Package (`.ehpk`)

```bash
npm run build
npm run pack
```

## Project Structure

- `app.json` — Even Hub manifest (`SDK 0.0.16`, `edition 202601`).
- `index.html` — Phone WebView companion shell (dark theme, zoom-locked).
- `src/main.ts` — Even G2 bridge initialization, protobuf-safe event routing, and QA-compliant root exit (`shutDownPageContainer(1)`).
- `docs/research/even-realities-g2-hackathon.md` — Primary-source hackathon & SDK research notes.
