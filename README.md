# Idle Capital Finder

Web app in sola lettura: incolli fino a 5 indirizzi EVM (o nomi ENS) e vedi tutto il capitale, quanto ne sta fermo e dove potrebbe rendere, con il rischio spiegato in una frase. Next.js 16 (App Router), dati veri da Zerion, DefiLlama e Alchemy.

Live: https://idle-capital-finder.vercel.app (deploy automatico da `main` su Vercel, progetto `idle-capital-finder` nel team Stemne).

Il PRD è in `docs/PRD.md`, la ricerca sulle API e i risultati dello spike in `docs/engineering.md`, le direzioni UX in `docs/design.md`.

## Avvio

```bash
npm install
cp .env.example .env.local   # poi riempi le chiavi
npm run dev
```

| Comando | Cosa fa |
| --- | --- |
| `npm run dev` | sviluppo su http://localhost:3000 |
| `npm run build` | build di produzione |
| `npm test` | test della logica di dominio (vitest) |
| `npm run typecheck` | TypeScript strict |
| `npm run spike` | matrice di copertura Zerion/DefiLlama sulle 7 chain |
| `npm run snapshot` | rigenera `data/demo-snapshot.json` dal dev server |

## Variabili d'ambiente

| Variabile | Obbligatoria | Note |
| --- | --- | --- |
| `ZERION_API_KEY` | sì | saldi e posizioni DeFi |
| `ALCHEMY_API_KEY` | sì | ENS e fallback dei saldi |
| `ADDRESS_HASH_SECRET` | sì | HMAC degli indirizzi (`openssl rand -hex 32`) |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | no | senza, la cache vive in memoria |
| `NEXT_PUBLIC_POSTHOG_KEY` / `_HOST` | no | senza, nessun evento |
| `CRON_SECRET` | no | protegge `/api/cron/warm` |

## Architettura

```
browser ──POST /api/portfolio──▶ route handler (Node)
                                   ├─ ENS → indirizzo (Alchemy, cache 24 h)
                                   ├─ per wallet, in parallelo: Zerion positions → prezzi DefiLlama → classificazione
                                   │     └─ se Zerion fallisce: Alchemy (solo saldi, stato "partial")
                                   ├─ pool DefiLlama (una chiave di cache per chain, 1 h) → opportunità
                                   └─ NDJSON: wallet… → opportunities → summary
```

- `lib/chains.ts`: chainMap (chainId ↔ Zerion ↔ DefiLlama ↔ Alchemy), `tokenKey`, nativo ↔ wrapped.
- `lib/domain/*`: funzioni pure e testate (classificazione, rischio, opportunità, riepilogo).
- `lib/sources/*`: Zerion, DefiLlama, Alchemy. `lib/http.ts`: timeout e backoff su 429/503 con `Retry-After`.
- `components/`: UI portata dal wireframe (shadcn/ui, Tailwind v4).

L'indirizzo demo (`vitalik.eth`) è servito da uno snapshot nel repo, senza chiamare le API.
