# CLAUDE.md: Idle Capital Finder

Progetto portfolio di Stefano (PM web3). Leggi `docs/PRD.md` prima di qualsiasi lavoro: è la fonte di verità su scope, regole di dominio e piano. `docs/engineering.md` contiene la ricerca sulle API e, in §7, i risultati dello spike con chiamate vere. `docs/design.md` le direzioni UX. Il wireframe originale (Vite) è in `../idle-capital-wireframe`.

Questa è una versione di Next.js con cambiamenti rispetto a quella che conosci: prima di scrivere codice Next leggi la guida in `node_modules/next/dist/docs/`. `cacheComponents` è attivo: niente `export const runtime` nei route handler.

## Stato

Settimane 1-3 del piano fatte: spike, backend (endpoint, chainMap, cache, classificazione, scoring, snapshot demo), UI con dati veri e tutti gli stati del PRD §7. Mancano: deploy su Vercel, PostHog configurato, test di usabilità, riconciliazione dei totali con gli explorer, LP on-chain (v1.1).

## Comandi

```bash
npm run dev        # sviluppo
npm test           # vitest su lib/domain
npm run typecheck
npm run build
npm run spike      # matrice di copertura con chiamate reali
npm run snapshot   # rigenera data/demo-snapshot.json (dev server acceso; BASE_URL per altra porta)
```

## Regole da rispettare

- **Scope MVP:** solo le 7 chain del PRD. Niente adapter custom per protocollo. Niente transazioni o connessione del wallet.
- **Chiave universale:** `tokenKey = "{chainId}:{address lowercase}"`; nativo = indirizzo zero. Join tra saldi e pool per indirizzo + chain, mai per simbolo.
- **Prezzi:** solo DefiLlama. Token senza prezzo, sotto 1 USD o non verificati da Zerion scartati lato server.
- **Logica di dominio** in funzioni pure e testate (`lib/domain/*`). Ogni soglia nuova va in una costante e in un test.
- **Errori parziali:** una chain o un wallet in errore non bloccano la risposta; ogni entità porta `chainStatus`. Backoff su 429/503 con `Retry-After`, max 3 tentativi.
- **Privacy:** nessun indirizzo nei log o negli eventi; usa `addressHash()` (HMAC-SHA256 con `ADDRESS_HASH_SECRET`).
- **Copy:** italiano, frasi brevi. Mai "dovresti" o "stai perdendo"; il rendimento è sempre un intervallo con "~". Disclaimer "Non è consulenza finanziaria" sempre visibile. Una sola riga di provenienza per schermata.
- **UI:** cifre tabellari su tutti i numeri; rischio = colore + forma + testo; layout senza salti durante il caricamento.
- **Accessibilità AA:** focus visibile, tastiera, target ≥ 44 px.

Quando un dato delle API non corrisponde a `docs/engineering.md`, fidati della risposta reale e aggiorna il documento.
