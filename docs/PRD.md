# Idle Capital Finder: PRD per lo sviluppo

Versione del 4 novembre 2026. Autore: Stefano Dessena.
Fonte completa (con review del team): https://claude.ai/artifact/WesLtANAR3acQvMDBLDp1P
Wireframe interattivo: https://claude.ai/artifact/TibtVYHAapTtpSTYbzeTZX (il codice è in questo repo).

## 1. In una frase

Web app in sola lettura: incolli fino a 5 indirizzi EVM e vedi tutto il tuo capitale, quanto ne sta fermo e dove potrebbe rendere, con il rischio spiegato in una frase. È una **demo da portfolio**, non un prodotto commerciale: deve dimostrare integrazione di API, modellazione dei dati, data visualization e decisioni di prodotto motivate.

## 2. Utente e problema

- **Persona:** "Luca", DeFi user da 1-3 anni, 2-5 wallet su più chain EVM, non segue il mercato ogni giorno.
- **Problema:** lascia stablecoin ed ETH fermi per settimane perché cercare un'opportunità sicura richiede tempo. Il costo del capitale fermo è invisibile.
- **Insight:** rendere quel costo un numero ("potrebbero fare ~X–Y USD/anno a rischio basso") spinge all'azione.
- **Validazione:** interviste saltate per scelta. Il "dove vs quanto" si verifica nel test di usabilità della settimana 3.

## 3. Obiettivi e non-obiettivi

**Obiettivi**
1. In meno di 60 secondi l'utente vede tutto il capitale (token + posizioni DeFi) e la quota ferma.
2. Per ogni asset fermo, fino a 3 opportunità sulla stessa chain con APY, TVL e rischio leggibile.
3. Ogni numero ha fonte e orario visibili.

**Non-obiettivi MVP**
- Connessione del wallet ed esecuzione di transazioni.
- Chain non EVM; chain fuori dalle 7 dell'MVP.
- Gestione delle posizioni (claim, rebalance, uscita).
- NFT, storico P&L, tasse, account utente.
- Raccomandazioni personalizzate o consulenza finanziaria.

## 4. Scope MVP

**Chain (7):** Ethereum (1), Base (8453), Arbitrum (42161), OP Mainnet (10), Polygon (137), BSC (56), Berachain (80094).
- v1.1: altre chain EVM coperte da Zerion (Robinhood Chain, Monad, Avalanche, Mantle, Gnosis, Katana; solo saldi su Arc, Plasma, Tempo, Ink).
- v2: Pharos, BOT Chain, Cronos, Rootstock, chain non EVM.

**Input:** fino a 5 indirizzi 0x o nomi ENS, uno per riga. Indirizzi demo cliccabili. Indirizzi ricordati nel browser con chip "Riapri".

**Schermata unica, dall'alto in basso (vedi wireframe):**
1. **Testata:** chip dei wallet + una sola riga di provenienza (fonti, orario, "N di 7 chain", parziali, errori).
2. **Referto (Overview):** riga "X USD su N wallet · N chain", poi la frase protagonista: "Di questi, **Y USD** non stanno rendendo. A rischio basso potrebbero fare ~A–B USD/anno." Sotto, barra 100% al lavoro / fermo / altro con legenda in percentuale.
3. **Inbox capitale fermo:** contatore (asset, USD, quanti senza opportunità), filtro rischio massimo Basso | Medio. Una riga per asset fermo, ordinate per valore: simbolo, chain · wallet, valore, intervallo USD/anno o "n/d", avviso gas sotto 100 USD, toggle "Lo tengo", pulsante "Vedi N" che espande fino a 3 opportunità. Gli asset tenuti apposta finiscono in fondo, esclusi dal conto, e il KPI si aggiorna subito.
4. **Dove stanno:** barre per chain segmentate per wallet; barre top 10 token con i fermi nel colore d'accento.
5. **Inventario (tab):** Token (tutti sopra 1 USD, con stato), Posizioni DeFi (protocollo, tipo, gambe dell'LP, chain, wallet, APY, valore), Copertura (stato per chain).
6. **Footer:** "Non è consulenza finanziaria".

**Opportunità (riga espansa):** protocollo · tipo, marcatore di rischio (forma + colore + testo), segnali scattati in una frase, APY totale con base e reward, barra APY base piena + reward tratteggiata, TVL, pulsante "Apri" verso il protocollo.

## 5. Regole di dominio

**Capitale fermo:** token in wallet di categoria stable o blue chip, valore ≥ 1 USD, non già a rendimento. Non dipende dall'esistenza di opportunità.

| Categoria | Esempi | Trattamento |
| --- | --- | --- |
| Stablecoin | USDC, USDT, DAI, HONEY | Fermo |
| Blue chip | ETH, WETH, WBTC, BNB | Fermo |
| Già a rendimento | stETH, aUSDC, sDAI (lista curata ~30 token) | Al lavoro |
| Altcoin / long tail | ARB, OP, BERA, meme | "Altro", fuori scope |
| Sotto 1 USD o senza prezzo affidabile | polvere, spam | Escluso |
| Posizioni DeFi e LP token | Aave, Uniswap, BEX | Al lavoro |

**Avviso gas:** asset fermo sotto 100 USD → "Il gas potrebbe costare più del rendimento".

**Scoring del rischio:** ogni pool parte da Basso e sale di un livello per ogni segnale:
- TVL sotto 10 M USD
- rischio di impermanent loss (pool non mono-asset, campo `ilRisk`)
- APY fatta per oltre il 50% di reward (`apyReward / (apyBase + apyReward)`)
- protocollo listato su DefiLlama da meno di 12 mesi (`listedAt`, approssimazione dichiarata)

0 segnali = Basso, 1 = Medio, 2+ = Alto (Alto mai mostrato nell'MVP). Ogni livello mostra quali segnali sono scattati.

**Opportunità:** pool DefiLlama sulla stessa chain il cui `underlyingTokens` contiene l'indirizzo del token; esclusi gli `outlier`; preferire `apyMean30d` quando c'è. Ordinamento: rischio, poi APY base. Massimo 3.

**Costo opportunità:** intervallo min-max di `valore × APY totale` sulle pool ammesse dal filtro di rischio. "n/d a rischio X" se non ce ne sono. Mai "stai perdendo".

**LP nell'MVP:** letti da Zerion, raggruppati con `group_id`. In v1.1: lettura on-chain delle riserve, LP "non in staking" nel gauge (Curve, Aerodrome, Velodrome) come opportunità "metti in staking", Uniswap V3/V4 fuori range. Il wireframe li mostra già come obiettivo.

## 6. Dati e architettura

| Fonte | Uso | Note |
| --- | --- | --- |
| Zerion API (`/v1/wallets/{a}/positions/`) | Saldi, posizioni DeFi, LP | Una chiamata per wallet copre tutte le chain; `filter[trash]` per lo spam; 503 + `Retry-After` mentre indicizza un wallet nuovo |
| DefiLlama `yields.llama.fi/pools` | Opportunità | Gratis, senza chiave; campi `apyBase`, `apyReward`, `apyMean30d`, `outlier`, `ilRisk`, `exposure`, `underlyingTokens` |
| DefiLlama `/prices/current/{chain:address}` | Prezzi | Unica fonte di prezzo |
| DefiLlama `api.llama.fi/protocols` | Età del protocollo | `listedAt` |
| Alchemy + viem | Fallback saldi, ENS, letture on-chain | Multicall3 |

**Flusso:** browser → route handler Next.js (runtime Node) → cache Upstash → fonti esterne. Il frontend non chiama mai le API esterne.

**Endpoint**
- `POST /api/portfolio` `{ addresses: string[] }` (max 5) → NDJSON in streaming: un blocco per wallet `{type:"wallet", wallet, balances, positions, chainStatus}`, poi `{type:"summary", totals, idleUsd, yieldRange}`.
- `GET /api/opportunities?chainId=&token=` → fino a 3 `Opportunity` con `risk`, `signals`, `apyBase`, `apyReward`, `apyMean30d`, `tvlUsd`, `url`.
- `GET /api/meta/coverage` → copertura per chain.
- (Il calcolo di idle e costo può stare lato client sui dati di `/api/portfolio`, come nel wireframe.)

**Modello dati:** chiave `tokenKey = "{chainId}:{address lowercase}"`, nativo come indirizzo zero. Entità `Wallet`, `Balance`, `Position`, `Token`, `Opportunity`, ognuna con `source`, `fetchedAt`, `chainStatus: ok | partial | unsupported | error`. Tabella `chainMap`: chainId ↔ slug Zerion ↔ nome DefiLlama ↔ RPC Alchemy. Normalizzazioni: nome chain → chainId, nativo ↔ wrapped, indirizzi in minuscolo.

**Cache (TTL):** pool 1 h (una chiave per chain, limite Upstash 10 MB per richiesta), prezzi 5 min, portfolio 5 min, ENS 24 h. Indirizzo demo come snapshot JSON nel repo. Un cron scalda le pool.

**Errori:** una chain o un wallet in errore non bloccano il resto. Backoff esponenziale su 429/503 rispettando `Retry-After`, max 3 tentativi, timeout 8 s per fonte. Validazione degli indirizzi nel client.

**Privacy:** chiavi solo lato server. Avviso che gli indirizzi passano a Zerion e Alchemy. In analytics e chiavi di cache solo `HMAC-SHA256(address, ADDRESS_HASH_SECRET)`. Nessun indirizzo nei log.

## 7. Design

- Stack UI: shadcn/ui (new-york, base neutral), Tailwind v4, lucide-react, Recharts solo se le barre in CSS non bastano.
- Font IBM Plex Sans + Mono, cifre tabellari su tutti i numeri. Dark di default, light disponibile.
- Un solo accento: `--idle` per il capitale fermo. Rischio con colore + forma (cerchio, triangolo, quadrato) + testo.
- Copy minimo: la frase di rischio resta; una riga di provenienza per schermata; tooltip solo per i valori esatti.
- Numeri: `9,2k`, `1,2 M`, `22 mld`, sempre in USD; intervalli "~380–520".
- Stati da coprire: caricamento progressivo per chain (totale "≥ X" finché mancano chain, layout fisso), copertura parziale, errore per chain con "Riprova", errore totale, wallet vuoto, nessun asset fermo, solo opportunità a rischio medio ("n/d"), indirizzo non valido.
- Mobile sotto 400 px: una colonna, tabelle con scroll orizzontale nel loro contenitore.
- Accessibilità AA: focus visibile, tastiera su toggle e filtri, target ≥ 44 px, stato annunciato del toggle.

## 8. Metriche

| Metrica | Target |
| --- | --- |
| Click su un'opportunità / sessioni con capitale fermo (North Star, escluse le sessioni demo) | ≥ 25% |
| Primi saldi visibili | < 5 s con cache calda o indirizzo demo |
| Overview completa | < 15 s a cache fredda |
| Sessioni con errore di caricamento | < 3% |
| "Ho capito il rischio" nel test di usabilità (5 persone) | 4 su 5 |

## 9. Piano

| Settimana | Obiettivo | Gate |
| --- | --- | --- |
| 1 | Spike API: chiavi, chiamate reali su 2-3 wallet, matrice di copertura sulle 7 chain, soglie tarate | Zerion restituisce saldi e posizioni sulle 7 chain; altrimenti solo saldi |
| 2 | Backend: endpoint, `chainMap`, cache, classificazione, scoring, snapshot demo | Totali riconciliati con gli explorer su 2 wallet |
| 3 | UI: porting del wireframe su Next.js con dati veri, tutti gli stati, mobile | Test di usabilità 4 su 5 + conferma del "dove" |
| 4 | Lancio: accessibilità, PostHog, deploy, case study | Demo live e case study pubblicato |

**Taglio se lo spike va male:** solo saldi su 5-6 chain, posizioni solo dove Zerion le dà gratis, nessun LP on-chain, indirizzo demo in snapshot.

## 10. Rischi aperti

- Copertura reale di Zerion sulle 7 chain da confermare con chiamate vere (Ethereum, Base, Arbitrum, OP, Polygon: posizioni "da verificare").
- Pool DefiLlama su Berachain da verificare.
- Token spam con soglia a 1 USD: scartare i token senza prezzo DefiLlama.
- Linguaggio: mai "dovresti", mai "stai perdendo"; disclaimer sempre visibile.
- Termini d'uso: Zerion Developer per prototipi, Vercel Hobby non commerciale.
