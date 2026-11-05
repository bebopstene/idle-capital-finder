# Idle Capital Finder: PRD for development

Version of November 4, 2026. Author: Stefano Dessena.
Full source (with team review): https://claude.ai/artifact/WesLtANAR3acQvMDBLDp1P
Interactive wireframe: https://claude.ai/artifact/TibtVYHAapTtpSTYbzeTZX (the code is in `../idle-capital-wireframe`).

> The product's UI copy is in Italian. Quoted UI strings below are translated, with the original Italian in parentheses where the exact wording matters.

## 1. In one sentence

A read-only web app: you paste up to 5 EVM addresses and see all your capital, how much of it is idle and where it could earn, with the risk explained in one sentence. It is a **portfolio demo**, not a commercial product: it must show API integration, data modeling, data visualization and well-argued product decisions.

## 2. User and problem

- **Persona:** "Luca", a DeFi user for 1-3 years, with 2-5 wallets on several EVM chains, who doesn't follow the market every day.
- **Problem:** he leaves stablecoins and ETH sitting for weeks because finding a safe opportunity takes time. The cost of idle capital is invisible.
- **Insight:** turning that cost into a number ("it could earn ~X–Y USD/year at low risk") prompts action.
- **Validation:** interviews were skipped on purpose. "Where vs how much" gets checked in the week-3 usability test.

## 3. Goals and non-goals

**Goals**
1. In under 60 seconds the user sees all their capital (tokens + DeFi positions) and the idle share.
2. For each idle asset, up to 3 opportunities on the same chain with APY, TVL and readable risk.
3. Every number shows its source and time.

**MVP non-goals**
- Wallet connection and transaction execution.
- Non-EVM chains; chains outside the 7 in the MVP.
- Position management (claim, rebalance, exit).
- NFTs, P&L history, taxes, user accounts.
- Personalized recommendations or financial advice.

## 4. MVP scope

**Chains (8):** Ethereum (1), Base (8453), Arbitrum (42161), OP Mainnet (10), Polygon (137), BSC (56), Berachain (80094), Hyperliquid (HyperEVM, 999). *Update: Hyperliquid added after the MVP. Only HyperEVM is read; HyperCore balances (the exchange's perp and spot accounts) are not EVM and are out of scope.*
- v1.1: other EVM chains covered by Zerion (Robinhood Chain, Monad, Avalanche, Mantle, Gnosis, Katana; balances only on Arc, Plasma, Tempo, Ink).
- v2: Pharos, BOT Chain, Cronos, Rootstock, non-EVM chains.

**Input:** up to 5 0x addresses or ENS names, one per line. Clickable demo addresses. Addresses remembered in the browser with a "Reopen" ("Riapri") chip.

**Single screen, top to bottom (see wireframe):**
1. **Header:** wallet chips + a single provenance line (sources, time, "N of 8 chains", partials, errors).
2. **Report (Overview):** the line "X USD across N wallets · N chains", then the hero sentence: "Of this, **Y USD** isn't earning. At low risk it could make ~A–B USD/year." Below, a 100% bar working / idle / other with a percentage legend.
3. **Idle capital inbox:** counter (assets, USD, how many have no opportunity), maximum risk filter Low | Medium. One row per idle asset, sorted by value: symbol, chain · wallet, value, USD/year range or "n/a", gas warning under 100 USD, "I'm keeping it" ("Lo tengo") toggle, a "See N" button that expands up to 3 opportunities. Assets kept on purpose move to the bottom, are excluded from the count, and the KPI updates immediately.
4. **Where it sits:** bars per chain segmented by wallet; top-10 token bars with idle ones in the accent color.
5. **Inventory (tabs):** Tokens (everything above 1 USD, with status), DeFi positions (protocol, type, LP legs, chain, wallet, APY, value), Coverage (status per chain).
6. **Footer:** "Not financial advice" ("Non è consulenza finanziaria").

**Opportunity (expanded row):** protocol · type, risk marker (shape + color + text), triggered signals in one sentence, total APY with base and reward, APY bar with solid base + dashed reward, TVL, an "Open" button to the protocol.

## 5. Domain rules

**Idle capital:** wallet tokens in the stable or blue-chip category, value ≥ 1 USD, not already earning. It does not depend on whether opportunities exist.

| Category | Examples | Treatment |
| --- | --- | --- |
| Stablecoin | USDC, USDT, DAI, HONEY | Idle |
| Blue chip | ETH, WETH, WBTC, BNB | Idle |
| Already earning | stETH, aUSDC, sDAI (curated list of ~30 tokens) | Working |
| Altcoin / long tail | ARB, OP, BERA, memecoins | "Other", out of scope |
| Under 1 USD or without a reliable price | dust, spam | Excluded |
| DeFi positions and LP tokens | Aave, Uniswap, BEX | Working |

**Gas warning:** idle asset under 100 USD → "Gas could cost more than the yield".

**Risk scoring:** every pool starts at Low and goes up one level for each signal:
- TVL under 10 M USD
- impermanent loss risk (non-single-asset pool, `ilRisk` field)
- APY more than 50% made of rewards (`apyReward / (apyBase + apyReward)`)
- protocol listed on DefiLlama for less than 12 months (`listedAt`, a declared approximation)
- *(added after the spike, see `engineering.md` §7)* protocol category with an off-chain counterparty, leverage or derivatives (RWA, basis trading, CeDeFi, derivatives, bridges…)

0 signals = Low, 1 = Medium, 2+ = High (High is never shown in the MVP). Every level shows which signals fired.

**Opportunities:** DefiLlama pools on the same chain whose `underlyingTokens` contains the token address; `outlier` pools excluded; prefer `apyMean30d` when available. Sorting: risk, then base APY. At most 3.

**Opportunity cost:** min-max range of `value × total APY` over the pools allowed by the risk filter. "n/a at risk X" when there are none. Never "you're losing".

**LPs in the MVP:** read from Zerion, grouped by `group_id`. In v1.1: on-chain reserve reads, LPs "not staked" in the gauge (Curve, Aerodrome, Velodrome) as a "stake it" opportunity, out-of-range Uniswap V3/V4. The wireframe already shows them as the target.

## 6. Data and architecture

| Source | Use | Notes |
| --- | --- | --- |
| Zerion API (`/v1/wallets/{a}/positions/`) | Balances, DeFi positions, LPs | One call per wallet covers every chain; `filter[trash]` for spam; 503 + `Retry-After` while it indexes a new wallet |
| DefiLlama `yields.llama.fi/pools` | Opportunities | Free, no key; fields `apyBase`, `apyReward`, `apyMean30d`, `outlier`, `ilRisk`, `exposure`, `underlyingTokens` |
| DefiLlama `/prices/current/{chain:address}` | Prices | Single price source |
| DefiLlama `api.llama.fi/protocols` | Protocol age | `listedAt` |
| Alchemy + viem | Balance fallback, ENS, on-chain reads | Multicall3 |

**Flow:** browser → Next.js route handler (Node runtime) → Upstash cache → external sources. The frontend never calls external APIs.

**Endpoints**
- `POST /api/portfolio` `{ addresses: string[] }` (max 5) → streaming NDJSON: one block per wallet `{type:"wallet", wallet, balances, positions, chainStatus}`, then `{type:"summary", totals, idleUsd, yieldRange}`.
- `GET /api/opportunities?chainId=&token=` → up to 3 `Opportunity` with `risk`, `signals`, `apyBase`, `apyReward`, `apyMean30d`, `tvlUsd`, `url`.
- `GET /api/meta/coverage` → coverage per chain.
- `POST /api/history` `{ period: day|week|month|year|max, wallets: [{ address, fungibleIds, rest, covered }] }` → `{ points: [unixSeconds, usd][], missing, estimated }`, the total value over time for the hero chart. Two parts are summed: (1) the real Zerion history `/wallets/{a}/charts/{period}` of wallet tokens, filtered to the 25 largest verified tokens per wallet (max 25 `filter[fungible_ids]`; without the filter Zerion counts spam, 1.19M vs 156k on vitalik.eth); (2) everything Zerion's chart does not see (DeFi positions net of loans, HyperEVM, which the chart returns as 0, and tokens beyond the 25) rebuilt as current quantity × DefiLlama historical prices (`coins.llama.fi/chart`, max 500 points per request, ~100 per token). If Zerion has no history for a wallet (e.g. a contract: "untrackable wallet address"), its covered tokens are rebuilt the same way. The client then shifts the series so the last point equals the app's total. Part (2) is an estimate: it ignores past deposits and withdrawals. `{ period, demo: true }` serves `data/demo-history.json`.
- (Idle and cost calculations can run client-side on `/api/portfolio` data, as in the wireframe.)

**Data model:** key `tokenKey = "{chainId}:{lowercase address}"`, native as the zero address. Entities `Wallet`, `Balance`, `Position`, `Token`, `Opportunity`, each with `source`, `fetchedAt`, `chainStatus: ok | partial | unsupported | error`. A `chainMap` table: chainId ↔ Zerion slug ↔ DefiLlama name ↔ Alchemy RPC. Normalizations: chain name → chainId, native ↔ wrapped, lowercase addresses.

**Cache (TTL):** pools 1 h (one key per chain, Upstash limit of 10 MB per request), prices 5 min, portfolio 5 min, ENS 24 h. Demo address as a JSON snapshot in the repo. A cron warms the pools.

**Errors:** a failing chain or wallet doesn't block the rest. Exponential backoff on 429/503 honoring `Retry-After`, max 3 attempts, 8 s timeout per source. Address validation in the client.

**Privacy:** keys server-side only. A notice that addresses are sent to Zerion and Alchemy. Analytics and cache keys only use `HMAC-SHA256(address, ADDRESS_HASH_SECRET)`. No addresses in logs.

## 7. Design

- UI stack: shadcn/ui (new-york, neutral base), Tailwind v4, lucide-react, Recharts only if CSS bars aren't enough.
- IBM Plex Sans + Mono fonts, tabular figures on every number. Dark by default, light available.
- A single accent: `--idle` for idle capital. Risk with color + shape (circle, triangle, square) + text.
- Minimal copy: the risk sentence stays; one provenance line per screen; tooltips only for exact values.
- Numbers: `9.2k`, `1.2 M`, `22 bn` (Italian formatting in the UI: `9,2k`, `1,2 M`, `22 mld`), always in USD; ranges "~380–520".
- States to cover: progressive loading per chain (total shown as "≥ X" while chains are missing, fixed layout), partial coverage, per-chain error with "Retry", total error, empty wallet, no idle assets, only medium-risk opportunities ("n/a"), invalid address.
- Mobile under 400 px: one column, tables scroll horizontally inside their container.
- WCAG AA accessibility: visible focus, keyboard on toggles and filters, targets ≥ 44 px, announced toggle state.

## 8. Metrics

| Metric | Target |
| --- | --- |
| Clicks on an opportunity / sessions with idle capital (North Star, demo sessions excluded) | ≥ 25% |
| First balances visible | < 5 s with a warm cache or the demo address |
| Full Overview | < 15 s with a cold cache |
| Sessions with a loading error | < 3% |
| "I understood the risk" in the usability test (5 people) | 4 out of 5 |

## 9. Plan

| Week | Goal | Gate |
| --- | --- | --- |
| 1 | API spike: keys, real calls on 2-3 wallets, coverage matrix on the 7 chains, calibrated thresholds | Zerion returns balances and positions on the 7 chains; otherwise balances only |
| 2 | Backend: endpoints, `chainMap`, cache, classification, scoring, demo snapshot | Totals reconciled with block explorers on 2 wallets |
| 3 | UI: wireframe ported to Next.js with real data, every state, mobile | Usability test 4 out of 5 + confirmation of the "where" |
| 4 | Launch: accessibility, PostHog, deploy, case study | Live demo and published case study |

**Cut if the spike goes badly:** balances only on 5-6 chains, positions only where Zerion provides them for free, no on-chain LPs, demo address as a snapshot.

## 10. Open risks

- Real Zerion coverage on the 7 chains to be confirmed with real calls (Ethereum, Base, Arbitrum, OP, Polygon: positions "to be verified"). *Update: confirmed on 6 of 7, see `engineering.md` §7.*
- DefiLlama pools on Berachain to be verified. *Update: 77 pools.*
- Spam tokens with a 1 USD threshold: drop tokens without a DefiLlama price. *Update: not enough, the Zerion `verified` flag is also required.*
- Language: never "you should", never "you're losing"; disclaimer always visible.
- Terms of use: Zerion Developer for prototypes, Vercel Hobby non-commercial.
