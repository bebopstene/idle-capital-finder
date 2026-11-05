# Idle Capital Finder

A read-only web app: paste up to 5 EVM addresses (or ENS names) and see all your capital, how much of it is sitting idle and where it could earn, with the risk explained in one sentence. Next.js 16 (App Router), real data from Zerion, DefiLlama and Alchemy.

Live: https://idle-capital-finder.vercel.app (auto-deployed from `main` on Vercel, project `idle-capital-finder` in the Stemne team).

The PRD is in `docs/PRD.md`, the API research and the spike results are in `docs/engineering.md`, the UX directions are in `docs/design.md`.

> The app's interface copy is in Italian by design: the target user and the usability test are Italian.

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
