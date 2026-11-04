# CLAUDE.md: Idle Capital Finder

Portfolio project by Stefano (web3 PM). Read `docs/PRD.md` before any work: it is the source of truth for scope, domain rules and plan. `docs/engineering.md` holds the API research and, in §7, the spike results from real calls. `docs/design.md` holds the UX directions. The original wireframe (Vite) lives in `../idle-capital-wireframe`.

This Next.js version has breaking changes compared to what you may know: read the guide in `node_modules/next/dist/docs/` before writing Next code. `cacheComponents` is on: no `export const runtime` in route handlers.

## Status

Weeks 1-3 of the plan are done: spike, backend (endpoints, chainMap, cache, classification, scoring, demo snapshot), UI on real data with every state from PRD §7. Deployed on Vercel with auto-deploy from `main`. Still to do: PostHog and Upstash configuration, usability test, reconciling totals against block explorers, on-chain LP reads (v1.1).

## Commands

```bash
npm run dev        # development
npm test           # vitest on lib/domain
npm run typecheck
npm run build
npm run spike      # coverage matrix from real calls
npm run snapshot   # regenerates data/demo-snapshot.json (dev server running; BASE_URL for another port)
```

## Rules

- **MVP scope:** only the 7 chains in the PRD. No custom per-protocol adapters. No transactions or wallet connection.
- **Universal key:** `tokenKey = "{chainId}:{lowercase address}"`; native = zero address. Join balances and pools by address + chain, never by symbol.
- **Prices:** DefiLlama only. Tokens without a price, under 1 USD or not verified by Zerion are dropped server-side.
- **Domain logic** lives in pure, tested functions (`lib/domain/*`). Every new threshold goes in a constant and a test.
- **Partial errors:** a failing chain or wallet never blocks the response; every entity carries `chainStatus`. Backoff on 429/503 honoring `Retry-After`, max 3 attempts.
- **Secrets:** API keys only in `.env.local` (git-ignored) and in Vercel as Sensitive variables. Never in code, docs, logs or `NEXT_PUBLIC_` variables (except PostHog).
- **Privacy:** no addresses in logs or events; use `addressHash()` (HMAC-SHA256 with `ADDRESS_HASH_SECRET`).
- **Copy (UI stays in Italian):** short sentences. Never "dovresti" ("you should") or "stai perdendo" ("you're losing"); yield is always a range with "~". The "Non è consulenza finanziaria" ("Not financial advice") disclaimer is always visible. One provenance line per screen.
- **UI:** tabular figures on every number; risk = color + shape + text; no layout shift during progressive loading.
- **WCAG AA accessibility:** visible focus, keyboard support, targets ≥ 44 px.
- **Git:** commit as `bebopstene` with the GitHub noreply email (already set in this repo's git config), otherwise Vercel blocks the deploy.

When API data doesn't match `docs/engineering.md`, trust the real response and update the document.
