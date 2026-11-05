# Engineer review — Idle Capital Finder

Checks of Nov 4, 2026 against the official documentation, opened on the web (sources listed in §6; numbers in [ ] refer to them). **Sections 1-6 were written without making API calls with a key**: no tool was tried on real addresses, so the thresholds (question 10) were left for the spike. The spike results with real calls are in §7. Legend: ✅ verified · ❌ missing from the official list · n.v. = not verified · *estimate* = my own assessment.

## 1. Comparison table: balances + DeFi positions + LPs

| Tool | Chains (out of 21) | DeFi positions | Free | Multi-chain in 1 call | Notes | Outcome |
|---|---|---|---|---|---|---|
| **Zerion API** | 16 listed; DeFi on a subset [1] | ✅ `GET /v1/wallets/{a}/positions/`, types deposit/staked/loan/reward/locked; LPs with `group_id` [6] | ✅ Developer $0: 2K req/day, 3 RPS; DeFi capped at 25% of the quota [3] | ✅ without `filter[chain_ids]` it returns every chain; not paginated [6][7] | Spam filter `filter[trash]` [7]; 503 + `Retry-After` while it indexes a new wallet [7]; APY not documented [6]; Builder $149/month [3] | **Primary** |
| **Alchemy** | 20 with RPC (BOT Chain missing) [11] | ❌ not documented [12] | ✅ 30M CU/month, 300 CUPS [13] | Portfolio API: 1 address × several networks, paginated, no prices [12] | Portfolio 200 CU/call, `eth_call` 26 CU [14]; RPC only on Pharos [15] | **RPC + balance fallback** |
| **GoldRush (Covalent)** | 16 (Cronos zkEVM only) [8] | ❌ no dedicated endpoint found [9] | ⚠️ only a 14-day trial (25K credits) "not for production launches"; Vibe Coding $10/month "not for commercial apps" [9] | n.v. | Robinhood Chain supported [10]; Plasma supported [8] | **Paid fallback** |
| Moralis | 10 EVM for DeFi positions (including Monad, Cronos) [17] | ✅ `/v1/wallets/{a}/defi/positions` [17] | ❌ no self-serve free plan; Starter at $149 [18] | ✅ `chains` parameter [17] | Attribution required on Starter/Pro [19] | Dropped |
| DeBank Cloud | n.v. | ✅ (well-known product) | ❌ prepaid units, no free plan found [20] | n.v. | Pro 100 RPS [20] | Dropped |
| Ankr Advanced | n.v. | ❌ | Freemium with no published quotas; 700 credits = $0.00007/req [21] | n.v. | — | Not a priority |
| Dune Sim | n.v. | — | — | — | According to a Zerion blog post (a competitor, so a biased source) it shuts down on August 1 [22]; the docs carry no shutdown notice [23] | Dropped |

For prices and yields **DefiLlama** is free and keyless: `/pools` is in the "Free API" list, which also includes `/prices/current/{coins}` [24]. The $300/month API plan is for other things [25].

## 2. Coverage matrix (S = balances, D = DeFi positions)

| # | Chain | ID ✅ | Zerion [1] | GoldRush [8] | Alchemy RPC [11] | Multicall3 [16] |
|---|---|---|---|---|---|---|
| 1 | Ethereum | 1 | S, D n.v.¹ | ✅ S | ✅ | n.v.² |
| 2 | Base | 8453 | S, D n.v.¹ | ✅ S | ✅ | ✅ |
| 3 | BSC | 56 | ✅ S+D | ✅ S | ✅ | ✅ |
| 4 | Arbitrum | 42161 | S, D n.v.¹ | ✅ S | ✅ | ✅ |
| 5 | Robinhood | 4663 [15] | ✅ S+D | ✅ S | ✅ | ❌ |
| 6 | Monad | 143 | ✅ S+D | ✅ S | ✅ | ✅ |
| 7 | Polygon | 137 | S, D n.v.¹ | ✅ S | ✅ | ✅ |
| 8 | Arc | 5042 [26] | ✅ S only | ✅ S | ✅ | ❌ |
| 9 | Avalanche | 43114 | ✅ S+D | ✅ S | ✅ | ✅ |
| 10 | Plasma | 9745 | ✅ S only | ✅ S | ✅ | ✅ |
| 11 | OP Mainnet | 10 | S, D n.v.¹ | ✅ S | ✅ | ✅ |
| 12 | Ink | 57073 | ✅ S only | ✅ S | ✅ | ✅ |
| 13 | Cronos | 25 | ❌ | ❌ (zkEVM only) | ✅ | ✅ |
| 14 | Pharos | 1672 [15] | ❌ | ❌ | ✅ (RPC only) | ❌ |
| 15 | Tempo | 4217 [27] | ✅ S only | ✅ S | ✅ | ❌ |
| 16 | Mantle | 5000 | ✅ S+D | ✅ S | ✅ | ✅ |
| 17 | Gnosis | 100 | ✅ S+D | ✅ S | ✅ | ✅ |
| 18 | Rootstock | 30 | ❌ | ❌ | ✅ | ✅ |
| 19 | BOT Chain | 677 (weak source [28]) | ❌ | ❌ | ❌ | ❌ |
| 20 | Katana | 747474 | ✅ S+D | ❌ | ✅ | ✅ |
| 21 | Berachain | 80094 | ✅ S+D | ✅ S | ✅ | ✅ |

¹ The chain is listed, but the summary didn't state the coverage type. Probably S+D, to be confirmed with a call (confirmed in §7). ² The page doesn't name it, but it's the most common case. ❌ under Multicall3 means "not in `deployments.json`": the contract might exist anyway.

All the chain IDs in the PRD are correct (question 2). I found a documented public RPC only for Tempo (`rpc.tempo.xyz` [27]) and BOT Chain (`rpc.botchain.ai` [28]). For the other chains it's better to use Alchemy with a key.

## 3. Recommended stack and costs

| Layer | Choice | Why |
|---|---|---|
| Balances + DeFi | **Zerion Developer** | 1 call per wallet across every chain, spam filtered, prices included |
| Balance fallback / on-chain LPs | **Alchemy Free** + **viem** + Multicall3 | Covers 20 of 21 chains |
| Prices | DefiLlama `/prices/current` (`chain:address`) | Free, a single source, as the PRD asks |
| Yield | DefiLlama `/pools` | Free, fields verified (§5) |
| App | **Next.js** (Node route handlers, not edge) | One repo; max function duration 300 s on Hobby [29] |
| Charts | **Recharts** | Has stacked and horizontal bars, Treemap and Scatter [32]; visx only if more control is needed |
| Cache | **Upstash Redis** | Free: 500K commands/month, 250 MB, max request 10 MB [30] |
| Hosting | **Vercel Hobby** | 1M invocations; personal non-commercial use [29]: fine for a portfolio, not for a product |
| Analytics | **PostHog** | 1M events/month free, 1-year retention [31] |

**Estimated cost: $0/month** plus the domain. If Zerion isn't enough: Builder at $149/month [3]. If balances on extra chains are needed: GoldRush Vibe at $10/month [9], but its terms need re-reading.

## 4. Short technical spec

**Architecture.** Browser → Next.js route handlers (Vercel, Node) → Upstash. Downstream: Zerion, DefiLlama, Alchemy RPC. Flow: addresses/ENS → normalization → per wallet (in parallel, ≤ 3 RPS) Zerion positions → filter < 1 USD and trash → join with the cached pool index → classification → streamed response.

**Endpoints**
- `POST /api/portfolio` `{addresses: string[≤5]}` → streaming NDJSON: `{type:"wallet", wallet, balances[], positions[], chainStatus{}}` per wallet, then `{type:"summary", totals, idleUsd, potentialYieldUsd}`. 5-minute cache per address.
- `GET /api/idle?addrHash=` → `IdleAsset[]` (`balanceId`, `valueUsd`, `costUsd|null`, `gasWarning`).
- `GET /api/opportunities?chainId&token` → `Opportunity[3]` with `riskLevel`, `signals[]`, `apyBase`, `apyReward`, `apyMean30d`, `tvlUsd`, `url`.
- `GET /api/meta/coverage` → `{chainId, balances, defi, lpOnchain, yieldsPools}[]`, generated from the matrix in §2.
- `POST /api/history` `{ period: day|week|month|year|max, wallets: [{ address, fungibleIds, rest, covered }] }` → `{ points: [unixSeconds, usd][], missing, estimated }`, the total value over time for the hero chart. Two parts are summed: (1) the real Zerion history `/wallets/{a}/charts/{period}` of wallet tokens, filtered to the 25 largest verified tokens per wallet (max 25 `filter[fungible_ids]`; without the filter Zerion counts spam, 1.19M vs 156k on vitalik.eth); (2) everything Zerion's chart does not see (DeFi positions net of loans, HyperEVM, which the chart returns as 0, and tokens beyond the 25) rebuilt as current quantity × DefiLlama historical prices (`coins.llama.fi/chart`, max 500 points per request, ~100 per token). If Zerion has no history for a wallet (e.g. a contract: "untrackable wallet address"), its covered tokens are rebuilt the same way. The client then shifts the series so the last point equals the app's total. Part (2) is an estimate: it ignores past deposits and withdrawals. `{ period, demo: true }` serves `data/demo-history.json`.

**Data model.** The universal key is `tokenKey = "{chainId}:{lowercase address}"`, with native as `0x000…000`, as DefiLlama does [5]. The entities are `Wallet`, `Balance`, `Position`, `Token` and `Opportunity`. Each also has the fields `source` (`zerion|alchemy|defillama`), `fetchedAt` and `chainStatus: ok|partial|unsupported|error`. A `chainMap` table links chainId, Zerion slug, DefiLlama name (e.g. "Robinhood Chain" [5]) and RPC.

**Cache (TTL).** DefiLlama pools 1 h, filtered by chain, one key per chain because the 10 MB per request limit [30] rules out a single blob. Prices 5 min. Portfolio 5 min. ENS 24 h. Demo address: a static JSON snapshot in the repo. Cold cache: a cron warms the pools.

**Errors.** A single failing wallet or chain produces `chainStatus:error`, and the rest still arrives. On 429/503, exponential backoff honoring `Retry-After`, with at most 3 attempts and an 8 s timeout per source. Invalid address or unresolved ENS: 400 with `field`, already validated in the client.

**Privacy.** Keys stay server-side only. Addresses are sent to Zerion and Alchemy, and the user must be told. PostHog and cache keys only get an HMAC-SHA256 of the address with a secret salt (a plain hash of a public address can be reversed with a dictionary). No addresses in logs.

## 5. Risks and answers to the brief

- **Q1 coverage.** A single tool that covers everything doesn't exist. Pharos and BOT Chain aren't covered by any data API, Cronos and Rootstock only via RPC. Zerion has no DeFi positions on Arc, Plasma, Tempo and Ink.
- **Q3 budget.** With Zerion: 5 wallets = 5 calls regardless of chains *(estimate based on [7])*. DeFi calls count toward the 25% cap, i.e. ~500 per day, so ~100 full loads per day without cache. Enough for a demo.
- **Q4 performance.** p75 < 5 s on a cold cache can't be guaranteed: Zerion answers 503 while it prepares a new wallet [7]. Proposal *(estimate)*: first balances within 5 s on a warm cache or the demo address, full Overview within 15 s cold, with progressive loading.
- **Q5 Yields.** I verified these fields: `apyBase`, `apyReward`, `apyMean30d`, `outlier`, `ilRisk`, `exposure`, `stablecoin`, `underlyingTokens`, `rewardTokens`, `predictions` [5]. The join by address is feasible, but it needs three normalizations: chain name → chainId, native ↔ wrapped, lowercase addresses. The `apyBase` field is sometimes `null`. In the sample I saw pools for Robinhood Chain and Plasma; for Monad, Arc, Tempo, Pharos, Katana, Ink and BOT n.v.
- **Q6 age.** The `listedAt` field of `/protocols` is a Unix timestamp [33]. It measures the DefiLlama listing date, not the protocol launch: use it as a declared proxy.
- **Q7 LPs.** Zerion groups an LP's legs with `group_id` [6]. For V3/V4 and gauges the docs say nothing (n.v.). The on-chain gauge is read with Voter.gauges(pool) and then balanceOf: ~2-3 `eth_call` per LP, in a Multicall *(estimate)*.
- **Q8 adapters** *(estimate)*: Aave V3 1-2 days, Lido 0.5, Uniswap V3 3-4. About a week in total: **to be avoided**.
- **Q9 terms.** Zerion Developer is meant for "prototypes and PoCs" and its license must be read [3]. Vercel Hobby only allows non-commercial use [29]. Moralis requires attribution [19].
- **Q10 thresholds.** Not tested: keys and 2-3 real wallets are needed in the spike (done, see §7).
- **Q11 MVP scope.** Ethereum, Base, Arbitrum, OP, Polygon, BSC, plus Berachain for storytelling. The other chains covered by Zerion go to v1.1. Pharos, BOT Chain, Cronos and Rootstock are deferred.

**Cut if the spike goes badly:** balances only on 5-6 chains, DeFi positions only where Zerion provides them for free, no adapters and no on-chain LPs (gauges in v2), demo address as a snapshot.

## 6. Sources (opened on Nov 4, 2026)
1. developers.zerion.io/reference/supported-blockchains
2. developers.zerion.io/pricing.md
3. zerion.io/api
4. developers.zerion.io/rate-limits.md
5. yields.llama.fi/pools
6. developers.zerion.io/recipes/defi-positions.md
7. developers.zerion.io/api-reference/wallets/get-wallet-fungible-positions.md
8. goldrush.dev/docs/goldrush-foundational-api/supported-chains.md
9. goldrush.dev/pricing.md
10. goldrush.dev/docs/changelog/20260708-robinhood-chain-now-live-on-goldrush.md
11. alchemy.com/docs/chains/llms.txt
12. alchemy.com/docs/how-to-get-crosschain-token-balances
13. support.alchemy.com/articles/5827006872-what-is-included-in-the-free-tier
14. alchemy.com/docs/reference/compute-unit-costs
15. alchemy.com/rpc/robinhood.md, alchemy.com/rpc/pharos.md
16. raw.githubusercontent.com/mds1/multicall3/main/deployments.json (+ github.com/mds1/multicall)
17. docs.moralis.com/data-api/evm/defi/wallet-positions.md
18. docs.moralis.com/web3-data-api/evm/pricing-plans
19. moralis.com/pricing
20. docs.cloud.debank.com/en/readme/open-api
21. ankr.com/docs/advanced-api/pricing
22. zerion.io/blog/migrating-from-dune-sim-to-zerion-api
23. docs.sim.dune.com/evm/supported-chains.md
24. api-docs.defillama.com/llms-free.txt
25. docs.llama.fi/pro-api
26. docs.bitquery.io/docs/blockchain/arc-mainnet
27. cdn.jsdelivr.net/npm/viem@2.48.8/chains/definitions/tempo.ts
28. raw.githubusercontent.com/winsznx/bull-rush/main/docs/MAINNET-DEPLOYMENT.md (third-party repo)
29. vercel.com/docs/plans/hobby-plan
30. upstash.com/pricing/redis.md
31. posthog.com/pricing.md
32. recharts.github.io/examples (StackedBarChart, ScatterChartWithCells): search result only, page not opened. The Treemap is therefore n.v.
33. api.llama.fi/protocols

## 7. Spike with real calls (Nov 4, 2026)

Calls with a key on two public wallets (vitalik.eth, nick.eth). Script: `npm run spike`.

| Chain | Zerion balances | Zerion DeFi positions | DefiLlama pools |
|---|---|---|---|
| Ethereum | ✅ | ✅ (129) | 4954 |
| Base | ✅ | ✅ (43) | 2562 |
| Arbitrum | ✅ | ✅ (30) | 890 |
| OP Mainnet | ✅ | ✅ (15) | 368 |
| Polygon | ✅ | ✅ (23) | 526 |
| BSC | ✅ | ✅ (5) | 630 |
| Berachain | ✅ | n.v. (0 in the test wallets) | 77 |
| Hyperliquid (HyperEVM) | ✅ | ✅ | 525 (75 above 1M TVL) |

**Hyperliquid (added 5 Nov 2026):** Zerion chain id `hyperevm`, DefiLlama pools chain `Hyperliquid L1`, price prefix `hyperliquid`, WHYPE `0x5555…5555`. Alchemy has `hyperliquid-mainnet`, but the network must be enabled on the Alchemy app before the fallback works there. HyperCore (perp and spot accounts on the exchange) is not EVM: it would need the Hyperliquid `info` API, not in scope yet.

**Week-1 gate passed:** Zerion returns balances and positions on 6 of 7 chains; Berachain still needs confirming with a wallet that has positions.

**What differs from the sections above**
- **Timing:** Zerion answers in 0.5-5 s with `filter[chain_ids]` on the 7 chains, ~10 s without the filter on a very large wallet. The per-attempt timeout is 20 s for Zerion and 25 s for the full DefiLlama lists (~10 MB), not 8 s. Full analysis on a cold cache: ~8 s.
- **Spam with a price:** a DefiLlama price isn't enough to filter spam (e.g. WHITE and MOODENG have a price with `confidence` 0.99). Only tokens with `fungible_info.flags.verified = true` on Zerion are kept. The Alchemy fallback doesn't have this flag.
- **Natives:** Zerion uses `address: null` for the native token; POL on Polygon is `0x…1010`. Both are normalized to the zero address.
- **LPs:** `group_id` is present, `protocol_module` tells the types apart. Zerion provides no APY (the "current APY" column shows "—").
- **DefiLlama pools:** the chain field is `"OP Mainnet"` for OP and `"BSC"` for BSC. `underlyingTokens` has mixed-case addresses.

**Calibrated thresholds**
- Added a fifth risk signal: the protocol's DefiLlama category is RWA, Basis Trading, CeDeFi, Derivatives, Leveraged Farming, bridge, Onchain Capital Allocator, Options or Synthetics. Without it, RWA funds and basis trades came out as "Low". To be validated with the PM.
- Pools under 1 M USD of TVL are excluded entirely (before, pools of a few thousand USD with unrealistic APYs showed up).
- `apyMean30d` is used for the range calculation when present; the UI also shows today's base/reward.
- Daily warm-up cron (`vercel.json`): Vercel Hobby doesn't allow hourly crons.
