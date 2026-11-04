# Idle Capital Finder: UX directions

Product Designer · Nov 4, 2026 · **concept, not implemented** · level: Draft

## 1. Principles from the Creative OS

1. **Levels of truth** (Creative rules): everything here is a *Draft* until Stefano chooses. The PRD thresholds (1 USD, 100 USD, 10 M) still need calibrating: the screens show them as parameters, not facts.
2. **Visual UI by default, minimal copy** (Creative rules › Design): the number and the bar do the talking, text only on request. **Conflict with the PRD, to be decided:** the PRD wants tooltips with the exact value, an "idle" badge, an "updated" badge and a risk sentence. Proposal: the risk sentence stays (it is the product), the "idle" badge becomes the accent color plus the label only in the table, source and timestamp go into a single provenance line per section.
3. **No default AI aesthetic** (Creative rules + Design critic §3.9): no identical cards with shadows, no uppercase eyebrows, no gradients. Tailwind leans toward Inter: pick a font with tabular figures for a reason (e.g. IBM Plex Sans/Mono, Google Fonts, self-hosted).
4. **Accessibility always** (Creative rules): risk = color + label + an icon with a distinct shape; focus and keyboard on toggles and filters; targets ≥ 44 px.
5. **2-3 truly different directions; if two look alike, redo one** (Creative direction §3). Here the axes are the mental model and the structure, not palette and fonts: the brief asks not to go high-fidelity, so palette and type pairing (required by §3) are deferred until after the choice. Flagged as an intentional deviation.
6. **One protagonist per view** (Design critic §3.1): drives the hierarchy of every screen.

## 2. Directions

### A. "Report": a narrative diagnosis
**Idea:** a single page that reads top-down like a medical report: sentence, evidence, detail.
**Aha:** the first sentence of the page, *after* the total but on the same line: "Of 48.2k USD, 21.6k isn't earning. With low-risk pools: 760-1,100 USD/year." A range (min-max of low-risk pools), never "you're losing".
**Screens:** landing = single centered field + demo · Overview = sentence + 100% bar + chains → below, "where it sits" and inventory · Idle = next section of the same page · Opportunities = inline expansion under the asset.

```
48.2k USD across 3 wallets · 6 chains
Of this, 21.6k isn't earning.  ~760-1,100 USD/year at low risk
[█████████████ working 55% ░░░░░░░░░░ idle 45%]
source: DefiLlama prices · 2 min ago · 1 partial chain ▸
-----------------------------------------------------
Where it sits        Ethereum ███████▓▓░░ 18.1k
                     Base     ████░░ 9.4k     ...
```
**Pros:** a very clear aha, great for the case study and for Luca who's "short on time". **Cons:** exploring users scroll a lot; long tables at the bottom. **Risk:** the sentence sounds like marketing if the range isn't credible. **Effort:** low.

### B. "Console": a dense dashboard
**Idea:** analytics-terminal style: KPIs in a row, global filters (chain, wallet, type), synced tables and charts.
**Aha:** a fourth KPI tile "potential yield", accent on the single "idle" tile.
**Screens:** landing = input + address list with labels · Overview = 4 KPIs + chain bars + treemap + 2 tables · Idle = tab with a sortable table · Opportunities = side panel with a scatter plot.

```
[Total 48.2k][Working 26.6k][Idle 21.6k 45%][Potential 0.8-1.1k/yr]
Filters: chain ▾ wallet ▾ type ▾            upd. 2 min · sources ▸
┌ chain×wallet ─────────┐┌ token treemap ────────┐
└───────────────────────┘└───────────────────────┘
token  chain  wallet  value  status   | positions ...
```
**Pros:** familiar (DeBank/Zerion), shows every viz in the PRD. **Cons:** it's the "how much", i.e. it remakes DeBank; the aha drowns among 4 tiles. **Risk:** zero differentiation in the portfolio. **Effort:** high (cross filters, 5 vizzes).

### C. "Inbox": a list of actions
**Idea:** every idle asset is an item to close: "look at opportunities" or "I'm keeping it on purpose".
**Aha:** a counter at the top that shrinks: "7 idle assets · 21.6k USD · 760-1,100 USD/year". Excluding an asset updates the number (answers the PM's point 4: intent goes straight into the KPI).
**Screens:** landing = input · Overview = reduced to a context strip · Idle = main screen, expandable rows · Opportunities = 3 comparable rows inside the row.

```
7 idle assets · 21.6k USD · ~760-1,100 USD/year     max risk: [Low|Medium]
▸ USDC  Base · Ledger      9.2k   ~380-520/yr        [See 3] [Keep it]
▾ ETH   Ethereum · Hot     6.1k   ~170-230/yr
   ● Low     Aave v3   base 2.8% · reward 0%  TVL 1.2 bn  → open
   ▲ Medium  Morpho    base 2.1% · reward 1.9% "half the APY in tokens" → open
▸ DAI   Arbitrum · Old     82    ⚠ gas may exceed the yield
not financial advice · opportunities from DefiLlama Yields · 1 h ago
```
**Pros:** drives action (North Star), different from competitors. **Cons:** the full PRD Overview takes a back seat. **Risk:** with few idle assets the list looks empty. **Effort:** medium.

## 3. Recommendation

**An explicit A + C mix.** Overview as the "Report" (sentence + bar + chains, compact tables below), Idle and Opportunities as the "Inbox". B dropped: it remakes DeBank, which is exactly the risk the PM flagged.
Viz proposals: **drop the APY × TVL scatter** (with 3 pools it's 3 dots; 3 aligned rows with a stacked base/reward APY bar and TVL as text work better); treemap → horizontal top-10 bars (more accessible, mobile for free). 3 vizzes remain: 100% bar, chain×wallet bars, base/reward APY bar. Works the same with 5 or 21 chains.

## 4. States and mobile

- **Progressive loading:** fixed-size layout from the first frame (no jumps). Per-chain rows that go from "queued" to "done"; total shown as "≥ 31.4k" while chains are missing; the aha sentence only once the "opportunities" step is complete.
- **Partial coverage:** provenance line "18 of 21 chains · 2 incoming · 1 error ▸"; unpriced LPs in the table with "—" and a reason; a notice "some positions may be missing" + supported protocols.
- **Errors:** failed chain = row with "retry"; total error = screen with retry + demo address; invalid address / unresolved ENS = inline on the field, per address.
- **Empty wallet:** "No tokens above 1 USD on these chains".
- **No idle assets:** good news, neutral tone, with the working total.
- **No opportunities / Medium only:** cost "n/a" instead of 0 (open question for the PM: circular definition).
- **Return visit:** addresses in localStorage with a "reopen" chip on the landing, privacy notice (addresses go to third-party APIs).
- **Mobile < 400 px:** 100% bar unchanged; chain bars stacked without wallet segments (tap for detail); tables → two-level rows; Inbox is already single-column.

## 5. Self-critique (Design critic)

- **Capture:** no screenshots taken: these are ASCII wireframes. The visual check at 375/1440 px is still to be done on the first prototype.
- **Hierarchy (§3.1):** in A the sentence and the bar compete; the bar must be subordinate.
- **Clutter (§3.5):** the provenance line risks turning into a badge per section: one per screen.
- **Accessibility (§3.7):** ● and ▲ need shape + text alongside; "Keep it" is a toggle and needs an announced state.
- **AI default (§3.9):** the Inbox risks identical rows; differentiate through value weight, not cards.
- The review is not an approval: Stefano's choice is needed.
