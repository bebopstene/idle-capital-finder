// Rigenera data/demo-snapshot.json e data/demo-history.json leggendo /api/portfolio dal dev server.
// Uso: npm run dev (in un altro terminale), poi `npm run snapshot`.
// L'indirizzo demo è pubblico (vitalik.eth); nello snapshot l'etichetta resta il nome ENS.
import { writeFileSync } from "node:fs"

const BASE = process.env.BASE_URL ?? "http://localhost:3000"
const ADDRESS = "0xd8da6bf26964af9d7eed9e03e53415d37aa96045"
const ENS = "vitalik.eth"

const res = await fetch(`${BASE}/api/portfolio`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ addresses: [ADDRESS] }),
})
if (!res.ok) throw new Error(`HTTP ${res.status}`)
const blocks = (await res.text()).trim().split("\n").map((l) => JSON.parse(l))
const history = {}
for (const b of blocks) {
  if (b.type === "wallet") {
    for (const period of ["day", "week", "month", "year", "max"]) {
      const h = await fetch(`${BASE}/api/history`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ period, wallets: [{ address: b.wallet.address, fungibleIds: b.fungibleIds, rest: b.rest, covered: b.covered }] }),
      })
      if (!h.ok) throw new Error(`storico ${period}: HTTP ${h.status}`)
      history[period] = (await h.json()).points
    }
    b.wallet.ens = ENS
    b.wallet.label = ENS
    b.wallet.hash = "demo"
    b.source = b.source === "zerion" ? "zerion" : b.source
  }
  if (b.type === "summary") b.demo = true
}
writeFileSync(new URL("../data/demo-snapshot.json", import.meta.url), JSON.stringify(blocks))
writeFileSync(new URL("../data/demo-history.json", import.meta.url), JSON.stringify(history))
const w = blocks.find((b) => b.type === "wallet")
console.log(`snapshot: ${w.balances.length} token, ${w.positions.length} posizioni, ${Object.keys(history).length} periodi di storico, ${Object.keys(blocks.find((b) => b.type === "opportunities").byToken).length} token con opportunità`)
