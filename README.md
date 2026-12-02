# Idle Capital Finder

**See how much of your crypto is sitting idle across all your wallets, and where it could earn, with the risk explained in plain words.**

Live demo: https://idle-capital-finder.vercel.app (click the demo address to try it without your own wallets)

Idle Capital Finder is a read-only web app. You paste up to 5 EVM addresses or ENS names, and in a few seconds it shows your whole portfolio across 8 chains, how much of it is idle (stablecoins and blue chips that earn nothing), and up to 3 yield opportunities on the same chain for each idle asset, each with a risk level and the reasons behind it.

It never connects a wallet, never asks for a signature and never moves funds. Next.js 16 (App Router), real data from Zerion, DefiLlama and Alchemy.

> The app's interface copy is in Italian by design: the target user and the usability test are Italian. Code, docs and this README are in English.

## Why it exists

DeFi users with several wallets often leave USDC or ETH untouched for weeks: checking every chain and comparing pools takes time, and the cost of doing nothing is invisible. This app turns that cost into one number: *"Of this, Y USD isn't earning. At low risk it could make ~A–B USD/year."*

It is a portfolio project built to show multi-source API integration, data modeling, data visualization and documented product decisions. The full product spec is in [`docs/PRD.md`](docs/PRD.md).

## What it does

- **Multi-wallet portfolio:** up to 5 addresses or ENS names, aggregated into one view: total value, wallets and chains, tokens and DeFi positions (lending, staking, LPs grouped by position).
- **Idle capital detection:** every token is classified as *idle*, *working* or *other* (see the rules below), and a 100% bar shows the split.
- **Idle capital inbox:** one row per idle asset, sorted by value, with an estimated USD/year range. A "keep it" toggle excludes assets you hold on purpose, and the totals update immediately.
- **Opportunities with explained risk:** up to 3 DefiLlama pools per asset on the same chain, with total APY (base + reward), TVL, a risk level (color + shape + text) and the exact signals that raised it. A filter caps the maximum risk (Low or Medium).
- **Where it sits:** value by chain split by wallet, top-10 tokens, portfolio value history per period.
- **Provenance everywhere:** each screen states its sources, the data time, chain coverage and any partial errors.
- **Resilient loading:** results stream in progressively (NDJSON). A failing chain or wallet never blocks the rest; it is marked as partial, and Alchemy is used as a balance fallback when Zerion fails.

## Supported chains

Ethereum, Base, Arbitrum, OP Mainnet, Polygon, BSC, Berachain and Hyperliquid (HyperEVM only; HyperCore exchange balances are not EVM and are out of scope).

## How it decides

**Idle capital:** tokens held in the wallet that are stablecoins (USDC, USDT, DAI, HONEY…) or blue chips (ETH, WETH, WBTC, BNB…), worth at least 1 USD and not already earning. Yield-bearing tokens (stETH, aUSDC, sDAI…) and DeFi positions count as *working*; altcoins are *other*; dust, spam and tokens without a reliable price are dropped. Idle assets under 100 USD get a "gas could cost more than the yield" warning.

**Risk score:** every pool starts at Low and goes up one level for each signal:

| Signal | Rule |
| --- | --- |
| Small pool | TVL under 10 M USD |
| Impermanent loss | not a single-asset pool |
| Reward-heavy yield | more than 50% of the APY paid in protocol tokens |
| Young protocol | listed on DefiLlama for less than 12 months |
| Complex strategy | off-chain counterparty, leverage or derivatives (RWA, basis trading, CeDeFi, bridges…) |

0 signals = Low, 1 = Medium, 2+ = High (High pools are never suggested).

**Opportunities:** DefiLlama pools on the same chain that contain the token's address (matched by chain + address, never by symbol), outliers excluded, 30-day mean APY preferred, sorted by risk then base APY. The yield range is min–max of `value × APY` over the pools allowed by the risk filter.

All thresholds live as constants in pure, unit-tested functions under `lib/domain/`.

## Privacy

- Read-only: no wallet connection, no signatures, no transactions.
- Addresses are never written to logs or analytics events; only an HMAC-SHA256 hash is used.
- Addresses you enter are remembered only in your own browser.
- All third-party API calls happen server-side; API keys never reach the browser.

## Tech stack

Next.js 16 (App Router, React 19), TypeScript (strict), Tailwind CSS v4 and shadcn/ui, viem, Vitest. Data: Zerion (balances and DeFi positions), DefiLlama (prices and yield pools), Alchemy (ENS and fallback balances). Optional: Upstash Redis (cache), PostHog (analytics). Hosted on Vercel with a daily cron that warms the pool cache.

Further docs: [`docs/engineering.md`](docs/engineering.md) (API research and spike results from real calls), [`docs/design.md`](docs/design.md) (UX directions).

## Limitations

- EVM only, 8 chains. Other chains are on the roadmap in the PRD.
- LP details come from Zerion; on-chain reserve reads and "unstaked LP" detection are planned for v1.1.
- Risk scoring is a transparent heuristic, not an audit of the protocols.

## Disclaimer

This is not financial advice. Yields and risk levels are estimates from public data and can be wrong or out of date. Do your own research before moving funds.

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in the keys
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | development server on http://localhost:3000 |
| `npm run build` | production build |
| `npm test` | domain logic tests (vitest) |
| `npm run typecheck` | strict TypeScript |
| `npm run spike` | Zerion/DefiLlama coverage matrix on the 8 chains |
| `npm run snapshot` | regenerates `data/demo-snapshot.json` from the dev server |

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `ZERION_API_KEY` | yes | balances and DeFi positions |
| `ALCHEMY_API_KEY` | yes | ENS and balance fallback |
| `ADDRESS_HASH_SECRET` | yes | HMAC of addresses (`openssl rand -hex 32`) |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | no | without them, the cache lives in memory |
| `NEXT_PUBLIC_POSTHOG_KEY` / `_HOST` | no | without them, no events are sent |
| `CRON_SECRET` | no | protects `/api/cron/warm` |

## Secrets

- API keys are never committed: `.env*` is git-ignored (only `.env.example`, with empty values, is tracked).
- Keys are read only in server code (`lib/sources/*`, route handlers). The browser never calls the external APIs, and the only `NEXT_PUBLIC_` variables are PostHog's, which are public by design.
- In production the keys are stored as Vercel **Sensitive** environment variables (write-only, not readable from the dashboard or the CLI).
- If a key ever leaks, rotate it at the provider (Zerion, Alchemy), then update it with `vercel env add NAME production --sensitive --force` and redeploy.

## Architecture

```
browser ──POST /api/portfolio──▶ route handler (Node)
                                   ├─ ENS → address (Alchemy, 24 h cache)
                                   ├─ per wallet, in parallel: Zerion positions → DefiLlama prices → classification
                                   │     └─ if Zerion fails: Alchemy (balances only, status "partial")
                                   ├─ DefiLlama pools (one cache key per chain, 1 h) → opportunities
                                   └─ NDJSON: wallet… → opportunities → summary
```

- `lib/chains.ts`: chainMap (chainId ↔ Zerion ↔ DefiLlama ↔ Alchemy), `tokenKey`, native ↔ wrapped.
- `lib/domain/*`: pure, tested functions (classification, risk, opportunities, summary).
- `lib/sources/*`: Zerion, DefiLlama, Alchemy. `lib/http.ts`: timeouts and backoff on 429/503 honoring `Retry-After`.
- `components/`: UI ported from the wireframe (shadcn/ui, Tailwind v4).

The demo address (`vitalik.eth`) is served from a snapshot in the repo, without calling the APIs.
