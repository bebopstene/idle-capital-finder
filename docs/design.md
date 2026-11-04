# Idle Capital Finder: direzioni UX

Product Designer · 4 nov 2026 · **concept, non implementato** · livello: Bozza

## 1. Principi dal Creative OS

1. **Livelli di verità** (Regole creative): tutto qui è *Bozza* finché Stefano non sceglie. Le soglie del PRD (1 USD, 100 USD, 10 M) restano da tarare: le schermate le mostrano come parametri, non come fatti.
2. **Visual UI by default, copy minimo** (Regole creative › Design): il numero e la barra parlano, il testo arriva solo su richiesta. **Conflitto col PRD, da decidere:** il PRD vuole tooltip con valore esatto, badge "fermo", badge "aggiornato", frase di rischio. Proposta: la frase di rischio resta (è il prodotto), il badge "fermo" diventa il colore d'accento più l'etichetta solo nella tabella, fonte e timestamp vanno in un'unica riga di provenienza per sezione.
3. **Niente estetica AI di default** (Regole creative + Design critic §3.9): niente card identiche con ombra, sopratitoli maiuscoli, gradienti. Tailwind tende a Inter: va scelto un font con cifre tabellari motivato (es. IBM Plex Sans/Mono, Google Fonts, self-hosted).
4. **Accessibilità sempre** (Regole creative): rischio = colore + etichetta + icona di forma diversa; focus e tastiera su toggle e filtri; target ≥ 44 px.
5. **2-3 direzioni davvero diverse; se due si somigliano, una va rifatta** (Creative direction §3). Qui gli assi sono il modello mentale e la struttura, non palette e font: il brief chiede di non andare in alta fedeltà, quindi palette e coppia tipografica (richieste da §3) sono rimandate a dopo la scelta. Lo segnalo come scostamento voluto.
6. **Un solo protagonista per vista** (Design critic §3.1): guida la gerarchia di ogni schermata.

## 2. Direzioni

### A. "Referto": diagnosi narrativa
**Idea:** una sola pagina che si legge dall'alto come un referto: frase, prova, dettaglio.
**Aha:** prima frase della pagina, *dopo* il totale ma nella stessa riga: "Di 48,2k USD, 21,6k non stanno rendendo. Con pool a rischio basso: 760-1.100 USD/anno." Intervallo (min-max delle pool basse), mai "stai perdendo".
**Schermate:** landing = campo unico centrato + demo · Overview = frase + barra 100% + chain → sotto, "dove stanno" e inventario · Idle = sezione successiva della stessa pagina · Opportunità = espansione inline sotto l'asset.

```
48,2k USD su 3 wallet · 6 chain
Di questi 21,6k non rendono.  ~760-1.100 USD/anno a rischio basso
[█████████████ al lavoro 55% ░░░░░░░░░░ fermo 45%]
fonte: DefiLlama prezzi · 2 min fa · 1 chain parziale ▸
-----------------------------------------------------
Dove stanno          Ethereum ███████▓▓░░ 18,1k
                     Base     ████░░ 9,4k     ...
```
**Pro:** aha chiarissimo, ottimo per case study e per Luca "poco tempo". **Contro:** chi vuole esplorare scorre molto; tabelle lunghe in fondo. **Rischio:** la frase sembra marketing se l'intervallo non è credibile. **Effort:** basso.

### B. "Console": dashboard densa
**Idea:** stile terminale di analisi: KPI in fila, filtri globali (chain, wallet, tipo), tabelle e grafici sincronizzati.
**Aha:** quarta KPI tile "rendimento potenziale", accento sull'unica tile "fermo".
**Schermate:** landing = input + lista indirizzi con etichette · Overview = 4 KPI + barre chain + treemap + 2 tabelle · Idle = tab con tabella ordinabile · Opportunità = pannello laterale con scatter.

```
[Totale 48,2k][Al lavoro 26,6k][Fermo 21,6k 45%][Potenz. 0,8-1,1k/a]
Filtri: chain ▾ wallet ▾ tipo ▾            agg. 2 min · fonti ▸
┌ chain×wallet ─────────┐┌ treemap token ────────┐
└───────────────────────┘└───────────────────────┘
token  chain  wallet  valore  stato   | posizioni ...
```
**Pro:** familiare (DeBank/Zerion), mostra tutte le viz del PRD. **Contro:** è il "quanto", cioè rifà DeBank; aha annegato tra 4 tile. **Rischio:** differenziazione nulla nel portfolio. **Effort:** alto (filtri incrociati, 5 viz).

### C. "Inbox": lista di azioni
**Idea:** ogni asset fermo è un elemento da chiudere: "guarda opportunità" oppure "lo tengo apposta".
**Aha:** contatore in testa che si riduce: "7 asset fermi · 21,6k · 760-1.100 USD/anno". Escludere un asset aggiorna il numero (risponde al punto 4 del PM: l'intento entra subito nel KPI).
**Schermate:** landing = input · Overview = ridotta a una striscia di contesto · Idle = schermata principale, righe espandibili · Opportunità = 3 righe confrontabili dentro la riga.

```
7 asset fermi · 21,6k USD · ~760-1.100 USD/anno     rischio max: [Basso|Medio]
▸ USDC  Base · Ledger      9,2k   ~380-520/a        [Vedi 3] [Lo tengo]
▾ ETH   Ethereum · Hot     6,1k   ~170-230/a
   ● Basso  Aave v3   base 2,8% · reward 0%  TVL 1,2 mld  → apri
   ▲ Medio  Morpho    base 2,1% · reward 1,9% "metà APY in token" → apri
▸ DAI   Arbitrum · Old     82    ⚠ il gas può superare il rendimento
non è consulenza finanziaria · opportunità da DefiLlama Yields · 1 h fa
```
**Pro:** porta all'azione (North Star), differente dai concorrenti. **Contro:** l'Overview completa del PRD passa in secondo piano. **Rischio:** con pochi asset fermi la lista sembra vuota. **Effort:** medio.

## 3. Raccomandazione

**Mix esplicito A + C.** Overview come "Referto" (frase + barra + chain, tabelle sotto in modo compatto), Idle e Opportunità come "Inbox". B scartata: rifà DeBank, che è proprio il rischio indicato dal PM.
Proposte sulle viz: **togliere lo scatter APY × TVL** (con 3 pool sono 3 punti; meglio 3 righe allineate con barra APY base/reward impilata e TVL come testo); treemap → barre orizzontali top 10 (più accessibile, mobile gratis). Restano 3 viz: barra 100%, barre chain×wallet, barra APY base/reward. Funziona uguale con 5 o 21 chain.

## 4. Stati e mobile

- **Caricamento progressivo:** layout a dimensioni fisse dal primo frame (niente salti). Righe per chain che passano da "in coda" a "fatto"; totale mostrato come "≥ 31,4k" finché mancano chain; frase aha solo a step "opportunità" completato.
- **Copertura parziale:** riga di provenienza "18 di 21 chain · 2 in arrivo · 1 errore ▸"; LP senza prezzo in tabella con "—" e motivo; avviso "alcune posizioni potrebbero mancare" + protocolli supportati.
- **Errori:** chain fallita = riga con "riprova"; errore totale = schermata con riprova + indirizzo demo; indirizzo non valido / ENS non risolto = inline sul campo, per indirizzo.
- **Wallet vuoto:** "Nessun token sopra 1 USD su queste chain".
- **Nessun asset fermo:** buona notizia, tono neutro, con totale al lavoro.
- **Nessuna opportunità / solo Medio:** costo "n/d" anziché 0 (domanda aperta per il PM: definizione circolare).
- **Ritorno:** indirizzi in localStorage con chip "riapri" sulla landing, avviso privacy (indirizzi passano ad API terze).
- **Mobile < 400 px:** barra 100% invariata; barre chain impilate senza segmenti wallet (tap per dettaglio); tabelle → righe a due livelli; Inbox già nativa a una colonna.

## 5. Auto-critica (Design critic)

- **Cattura:** non ho fatto screenshot: sono wireframe ASCII. Il controllo visivo a 375/1440 px resta da fare sul primo prototipo.
- **Gerarchia (§3.1):** in A la frase e la barra competono; la barra va subordinata.
- **Clutter (§3.5):** la riga di provenienza rischia di diventare un badge per sezione: una sola per schermata.
- **Accessibilità (§3.7):** ● e ▲ vanno affiancati da forma + testo; "Lo tengo" è un toggle, serve stato annunciato.
- **AI default (§3.9):** la Inbox rischia righe identiche; differenziare con peso del valore, non con card.
- La revisione non è un'approvazione: serve la scelta di Stefano.
