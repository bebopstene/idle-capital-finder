# Engineer review — Idle Capital Finder

Verifiche del 4 nov 2026 sulla documentazione ufficiale, aperta via web (elenco delle fonti in §6, i numeri tra [ ] rimandano lì). **Non ho fatto chiamate API con una chiave**: nessun tool è stato provato con indirizzi reali, quindi le soglie (domanda 10) restano da tarare nello spike. Legenda: ✅ verificato · ❌ assente dalla lista ufficiale · n.v. = non verificato · *stima* = valutazione mia.

## 1. Tabella comparativa: saldi + posizioni DeFi + LP

| Tool | Chain (su 21) | Posizioni DeFi | Gratis | Multi-chain in 1 chiamata | Note | Esito |
|---|---|---|---|---|---|---|
| **Zerion API** | 16 elencate; DeFi su un sottoinsieme [1] | ✅ `GET /v1/wallets/{a}/positions/`, tipi deposit/staked/loan/reward/locked; LP con `group_id` [6] | ✅ Developer 0 $: 2K req/giorno, 3 RPS; DeFi limitato al 25% della quota [3] | ✅ senza `filter[chain_ids]` restituisce tutte le chain; non paginato [6][7] | Filtro spam `filter[trash]` [7]; 503 + `Retry-After` mentre indicizza un wallet nuovo [7]; APY non documentato [6]; Builder 149 $/mese [3] | **Primaria** |
| **Alchemy** | 20 con RPC (manca BOT Chain) [11] | ❌ non documentate [12] | ✅ 30M CU/mese, 300 CUPS [13] | Portfolio API: 1 indirizzo × più network, paginata, senza prezzi [12] | Portfolio 200 CU/chiamata, `eth_call` 26 CU [14]; su Pharos solo RPC [15] | **RPC + fallback saldi** |
| **GoldRush (Covalent)** | 16 (Cronos solo zkEVM) [8] | ❌ endpoint dedicato non trovato [9] | ⚠️ solo una trial di 14 giorni (25K crediti) “non per lanci in produzione”; Vibe Coding 10 $/mese “non per app commerciali” [9] | n.v. | Robinhood Chain supportata [10]; Plasma supportata [8] | **Fallback a pagamento** |
| Moralis | 10 EVM per le posizioni DeFi (tra cui Monad, Cronos) [17] | ✅ `/v1/wallets/{a}/defi/positions` [17] | ❌ nessun piano gratuito self-serve; Starter a 149 $ [18] | ✅ parametro `chains` [17] | Attribuzione obbligatoria su Starter/Pro [19] | Scartato |
| DeBank Cloud | n.v. | ✅ (prodotto noto) | ❌ unità prepagate, nessun piano gratuito trovato [20] | n.v. | Pro 100 RPS [20] | Scartato |
| Ankr Advanced | n.v. | ❌ | Freemium senza quote pubblicate; 700 crediti = 0,00007 $/req [21] | n.v. | — | Non prioritario |
| Dune Sim | n.v. | — | — | — | Secondo un blog di Zerion (concorrente, quindi fonte di parte) chiude il 1° agosto [22]; la doc non ha avvisi di chiusura [23] | Scartato |

Per prezzi e yield **DefiLlama** è gratuito e senza chiave: `/pools` è nella lista “Free API”, che comprende anche `/prices/current/{coins}` [24]. Il piano API a 300 $/mese serve per altro [25].

## 2. Matrice di copertura (S = saldi, D = posizioni DeFi)

| # | Chain | ID ✅ | Zerion [1] | GoldRush [8] | Alchemy RPC [11] | Multicall3 [16] |
|---|---|---|---|---|---|---|
| 1 | Ethereum | 1 | S, D n.v.¹ | ✅ S | ✅ | n.v.² |
| 2 | Base | 8453 | S, D n.v.¹ | ✅ S | ✅ | ✅ |
| 3 | BSC | 56 | ✅ S+D | ✅ S | ✅ | ✅ |
| 4 | Arbitrum | 42161 | S, D n.v.¹ | ✅ S | ✅ | ✅ |
| 5 | Robinhood | 4663 [15] | ✅ S+D | ✅ S | ✅ | ❌ |
| 6 | Monad | 143 | ✅ S+D | ✅ S | ✅ | ✅ |
| 7 | Polygon | 137 | S, D n.v.¹ | ✅ S | ✅ | ✅ |
| 8 | Arc | 5042 [26] | ✅ solo S | ✅ S | ✅ | ❌ |
| 9 | Avalanche | 43114 | ✅ S+D | ✅ S | ✅ | ✅ |
| 10 | Plasma | 9745 | ✅ solo S | ✅ S | ✅ | ✅ |
| 11 | OP Mainnet | 10 | S, D n.v.¹ | ✅ S | ✅ | ✅ |
| 12 | Ink | 57073 | ✅ solo S | ✅ S | ✅ | ✅ |
| 13 | Cronos | 25 | ❌ | ❌ (solo zkEVM) | ✅ | ✅ |
| 14 | Pharos | 1672 [15] | ❌ | ❌ | ✅ (solo RPC) | ❌ |
| 15 | Tempo | 4217 [27] | ✅ solo S | ✅ S | ✅ | ❌ |
| 16 | Mantle | 5000 | ✅ S+D | ✅ S | ✅ | ✅ |
| 17 | Gnosis | 100 | ✅ S+D | ✅ S | ✅ | ✅ |
| 18 | Rootstock | 30 | ❌ | ❌ | ✅ | ✅ |
| 19 | BOT Chain | 677 (fonte debole [28]) | ❌ | ❌ | ❌ | ❌ |
| 20 | Katana | 747474 | ✅ S+D | ❌ | ✅ | ✅ |
| 21 | Berachain | 80094 | ✅ S+D | ✅ S | ✅ | ✅ |

¹ La chain è elencata, ma il riepilogo non riportava il tipo di copertura. Probabile S+D, da confermare con una chiamata. ² La pagina non lo nomina, ma è il caso più diffuso. ❌ in Multicall3 vuol dire “non presente in `deployments.json`”: il contratto potrebbe esistere lo stesso.

Tutti i chain ID del PRD sono corretti (domanda 2). Ho trovato un RPC pubblico documentato solo per Tempo (`rpc.tempo.xyz` [27]) e BOT Chain (`rpc.botchain.ai` [28]). Per le altre chain conviene usare Alchemy con chiave.

## 3. Stack raccomandato e costi

| Strato | Scelta | Motivo |
|---|---|---|
| Saldi + DeFi | **Zerion Developer** | 1 chiamata per wallet su tutte le chain, spam filtrato, prezzi inclusi |
| Fallback saldi / LP on-chain | **Alchemy Free** + **viem** + Multicall3 | Copre 20 chain su 21 |
| Prezzi | DefiLlama `/prices/current` (`chain:address`) | Gratis, una sola fonte, come chiede il PRD |
| Yield | DefiLlama `/pools` | Gratis, campi verificati (§5) |
| App | **Next.js** (route handler Node, non edge) | Un solo repo; durata massima delle funzioni 300 s su Hobby [29] |
| Grafici | **Recharts** | Ha barre impilate e orizzontali, Treemap e Scatter [32]; visx solo se serve più controllo |
| Cache | **Upstash Redis** | Free: 500K comandi/mese, 250 MB, richiesta max 10 MB [30] |
| Hosting | **Vercel Hobby** | 1M invocazioni; uso personale non commerciale [29]: va bene per un portfolio, non per un prodotto |
| Analytics | **PostHog** | 1M eventi/mese gratis, retention di 1 anno [31] |

**Costo stimato: 0 $/mese** più il dominio. Se Zerion non basta: Builder a 149 $/mese [3]. Se servono saldi su chain extra: GoldRush Vibe a 10 $/mese [9], ma i termini vanno riletti.

## 4. Spec tecnica sintetica

**Architettura.** Browser → Next.js route handlers (Vercel, Node) → Upstash. A valle: Zerion, DefiLlama, Alchemy RPC. Flusso: indirizzi/ENS → normalizzazione → per ogni wallet (in parallelo, ≤ 3 RPS) Zerion positions → filtro < 1 USD e trash → join con il pool index in cache → classificazione → risposta in streaming.

**Endpoint**
- `POST /api/portfolio` `{addresses: string[≤5]}` → NDJSON in streaming: `{type:"wallet", wallet, balances[], positions[], chainStatus{}}` per wallet, poi `{type:"summary", totals, idleUsd, potentialYieldUsd}`. Cache 5 min per indirizzo.
- `GET /api/idle?addrHash=` → `IdleAsset[]` (`balanceId`, `valueUsd`, `costUsd|null`, `gasWarning`).
- `GET /api/opportunities?chainId&token` → `Opportunity[3]` con `riskLevel`, `signals[]`, `apyBase`, `apyReward`, `apyMean30d`, `tvlUsd`, `url`.
- `GET /api/meta/coverage` → `{chainId, balances, defi, lpOnchain, yieldsPools}[]`, generato dalla matrice in §2.

**Modello dati.** La chiave universale è `tokenKey = "{chainId}:{address lowercase}"`, con il nativo come `0x000…000`, come fa DefiLlama [5]. Le entità sono `Wallet`, `Balance`, `Position`, `Token` e `Opportunity`. Ognuna ha in più i campi `source` (`zerion|alchemy|defillama`), `fetchedAt` e `chainStatus: ok|partial|unsupported|error`. Serve una tabella `chainMap` che lega chainId, slug Zerion, nome DefiLlama (es. "Robinhood Chain" [5]) e RPC.

**Cache (TTL).** Pool DefiLlama 1 h, filtrate per chain, una chiave per chain perché il limite di 10 MB per richiesta [30] esclude un blob unico. Prezzi 5 min. Portfolio 5 min. ENS 24 h. Indirizzo demo: snapshot JSON statico nel repo. Cache fredda: un cron scalda le pool.

**Errori.** Un singolo wallet o chain in errore produce `chainStatus:error`, e il resto arriva lo stesso. Su 429/503 si fa backoff esponenziale rispettando `Retry-After`, con al massimo 3 tentativi e un timeout di 8 s per fonte. Indirizzo non valido o ENS non risolto: 400 con `field`, validato già nel client.

**Privacy.** Le chiavi restano solo sul server. Gli indirizzi vengono inviati a Zerion e Alchemy, e questo va scritto all'utente. In PostHog e nelle chiavi di cache finisce solo un HMAC-SHA256 dell'indirizzo con un salt segreto (un hash semplice di un indirizzo pubblico si inverte con un dizionario). Niente indirizzi nei log.

## 5. Rischi e risposte al brief

- **Q1 copertura.** L'unico tool che copre tutto non esiste. Pharos e BOT Chain non sono coperti da nessuna API dati, Cronos e Rootstock solo via RPC. Zerion non ha posizioni DeFi su Arc, Plasma, Tempo e Ink.
- **Q3 budget.** Con Zerion: 5 wallet = 5 chiamate a prescindere dalle chain *(stima basata su [7])*. Le chiamate DeFi rientrano nel tetto del 25%, cioè ~500 al giorno, quindi ~100 caricamenti completi al giorno senza cache. Per una demo è sufficiente.
- **Q4 performance.** p75 < 5 s a cache fredda non è garantibile: Zerion risponde 503 mentre prepara un wallet nuovo [7]. Proposta *(stima)*: primi saldi entro 5 s su cache calda o indirizzo demo, Overview completa entro 15 s a freddo, con caricamento progressivo.
- **Q5 Yields.** Ho verificato questi campi: `apyBase`, `apyReward`, `apyMean30d`, `outlier`, `ilRisk`, `exposure`, `stablecoin`, `underlyingTokens`, `rewardTokens`, `predictions` [5]. Il join per indirizzo è fattibile, ma servono tre normalizzazioni: nome chain → chainId, nativo ↔ wrapped, indirizzi in minuscolo. Il campo `apyBase` a volte è `null`. Nell'estratto ho visto pool per Robinhood Chain e Plasma; per Monad, Arc, Tempo, Pharos, Katana, Ink e BOT n.v.
- **Q6 età.** Il campo `listedAt` di `/protocols` è un timestamp Unix [33]. Misura la data di listing su DefiLlama, non il lancio del protocollo: va usato come proxy dichiarato.
- **Q7 LP.** Zerion raggruppa le gambe di un LP con `group_id` [6]. Per V3/V4 e i gauge la doc non dice nulla (n.v.). Il gauge on-chain si legge con Voter.gauges(pool) e poi balanceOf: ~2-3 `eth_call` per LP, in Multicall *(stima)*.
- **Q8 adapter** *(stima)*: Aave V3 1-2 giorni, Lido 0,5, Uniswap V3 3-4. In tutto circa una settimana: **da evitare**.
- **Q9 termini.** Zerion Developer è pensato per “prototipi e PoC” e la licenza va letta [3]. Vercel Hobby ammette solo uso non commerciale [29]. Moralis richiede attribuzione [19].
- **Q10 soglie.** Non testate: servono chiavi e 2-3 wallet reali nello spike.
- **Q11 scope MVP.** Ethereum, Base, Arbitrum, OP, Polygon, BSC, più Berachain come storytelling. Le altre chain coperte da Zerion vanno in v1.1. Pharos, BOT Chain, Cronos e Rootstock sono da rimandare.

**Taglio se lo spike va male:** solo saldi su 5-6 chain, posizioni DeFi solo dove Zerion le dà gratis, nessun adapter e nessun LP on-chain (gauge in v2), indirizzo demo in snapshot.

## 6. Fonti (aperte il 4 nov 2026)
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
28. raw.githubusercontent.com/winsznx/bull-rush/main/docs/MAINNET-DEPLOYMENT.md (repo di terzi)
29. vercel.com/docs/plans/hobby-plan
30. upstash.com/pricing/redis.md
31. posthog.com/pricing.md
32. recharts.github.io/examples (StackedBarChart, ScatterChartWithCells): solo risultato di ricerca, pagina non aperta. Il Treemap è quindi n.v.
33. api.llama.fi/protocols

## 7. Spike con chiamate reali (4 nov 2026)

Chiamate con chiave su due wallet pubblici (vitalik.eth, nick.eth). Script: `npm run spike`.

| Chain | Saldi Zerion | Posizioni DeFi Zerion | Pool DefiLlama |
|---|---|---|---|
| Ethereum | ✅ | ✅ (129) | 4954 |
| Base | ✅ | ✅ (43) | 2562 |
| Arbitrum | ✅ | ✅ (30) | 890 |
| OP Mainnet | ✅ | ✅ (15) | 368 |
| Polygon | ✅ | ✅ (23) | 526 |
| BSC | ✅ | ✅ (5) | 630 |
| Berachain | ✅ | n.v. (0 nei wallet di test) | 77 |

**Gate della settimana 1 superato:** Zerion restituisce saldi e posizioni su 6 chain su 7; Berachain resta da confermare con un wallet che abbia posizioni.

**Cosa è diverso da quanto scritto sopra**
- **Tempi:** Zerion risponde in 0,5-5 s con `filter[chain_ids]` sulle 7 chain, ~10 s senza filtro su un wallet molto grande. Il timeout per tentativo è 20 s per Zerion e 25 s per le liste complete di DefiLlama (~10 MB), non 8 s. Analisi completa a cache fredda: ~8 s.
- **Spam con prezzo:** il prezzo DefiLlama non basta a filtrare lo spam (es. WHITE, MOODENG hanno prezzo con `confidence` 0,99). Si tengono solo i token con `fungible_info.flags.verified = true` su Zerion. Il fallback Alchemy non ha questo flag.
- **Nativi:** Zerion usa `address: null` per il nativo; POL su Polygon è `0x…1010`. Entrambi normalizzati all'indirizzo zero.
- **LP:** `group_id` presente, `protocol_module` distingue i tipi. Nessun APY da Zerion (colonna "APY attuale" = "—").
- **Pool DefiLlama:** il campo chain per OP è `"OP Mainnet"`, per BSC `"BSC"`. `underlyingTokens` ha indirizzi in maiuscolo misto.

**Soglie tarate**
- Aggiunto un quinto segnale di rischio: categoria DefiLlama del protocollo in RWA, Basis Trading, CeDeFi, Derivatives, Leveraged Farming, bridge, Onchain Capital Allocator, Options, Synthetics. Senza, fondi RWA e basis trade risultavano "Basso". Da validare con il PM.
- Pool sotto 1 M USD di TVL escluse del tutto (prima apparivano pool da poche migliaia di USD con APY irrealistiche).
- `apyMean30d` usata per il calcolo dell'intervallo quando presente; in UI si mostra anche base/reward di oggi.
- Cron di riscaldamento giornaliero (`vercel.json`): Vercel Hobby non permette cron orari.
