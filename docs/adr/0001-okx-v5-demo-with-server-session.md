---
status: accepted
---

# Use OKX V5 Demo with Server-Managed Credentials over Bybit & Exchange OAuth2

We chose **OKX V5 Demo Trading** (`https://www.okx.com/api/v5/*` with header `x-simulated-trading: 1`) configured via server-side environment variables instead of Bybit V5 Demo or user-facing Exchange OAuth2 login.

## Considered Options

- **Bybit V5 Demo**: Live probes from US cloud IPs returned `HTTP 403` CloudFront geo-blocks on `api.bybit.com` and `api-demo.bybit.com`, creating high risk during development, CI verification, and judging from US regions.
- **Bybit / OKX OAuth2 Login**: Both exchanges restrict OAuth2 to manually vetted API/FD Broker partners requiring email approval over days/weeks and do not offer self-service OAuth for demo accounts.
- **User-pasted API keys in WebView**: Adds setup friction for judges and traders and exposes credentials in client sessions.

## Consequences

- **Global live verification**: OKX V5 Demo (`x-simulated-trading: 1`, ~160 live normal USDT-SWAP pairs including `GRAM-USDT-SWAP`) and public market endpoints work globally without KYC or US geo-blocks; all 32 Takyo catalog symbols are verified live directly against the Demo environment (preventing mainnet-only `51001` instrument mismatches).
- **Zero-friction UX**: Traders and judges get live demo execution immediately without pasting API keys; Broker OAuth2 remains a documented post-hackathon production roadmap item.
- **Shared demo sandbox**: All requests against a single Coolify deployment share one OKX Demo account, which is acceptable for a hackathon demo where no real funds exist and per-order risk caps are enforced server-side.
