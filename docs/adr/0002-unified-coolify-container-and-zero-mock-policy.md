---
status: accepted
---

# Unified Full-Stack Coolify Container and Zero-Mock Live Data Policy

We deploy Takyo as a **single unified Node.js/TypeScript Docker container** on self-hosted Coolify that serves both the CORS-enabled `/api/*` backend proxy (with `/health`) and the built WebView companion frontend (`dist/`), and we enforce a strict **zero-mock data policy** across all endpoints.

## Considered Options

- **Split frontend/backend deployments**: Requires managing two Coolify services, two domains, and extra CORS/env coordination under a tight hackathon deadline.
- **Client-side simulated paper ledger**: Common among other Track 03 entries, but contradicts our goal of full live exchange integration and weakens technical credibility.

## Consequences

- **One-click Coolify deploy & dual access**: One HTTPS origin satisfies `app.json`'s strict full-origin `network` whitelist for the `.ehpk` package while also letting judges inspect the mobile companion UI directly in any browser.
- **Strict honesty when credentials are missing**: Live prices, funding rates, and crypto news RSS always work with zero keys; if `OKX_DEMO_*` keys are unset in a local clone, write actions return a clear configuration message rather than fabricating fake order fills. If `GROQ_API_KEY` is unset, narrative sentiment degrades deterministically from live OKX metrics and live RSS headlines rather than hardcoded strings.
