// Spike API: chiama Zerion e DefiLlama su 2-3 indirizzi reali e stampa una matrice di copertura
// per le 8 chain dell'MVP. Uso: npm run spike [-- 0xindirizzo …]
// Gli indirizzi non vengono stampati: solo i primi 6 caratteri.

const CHAINS = [
  { name: "Ethereum", zerion: "ethereum", llama: "Ethereum" },
  { name: "Base", zerion: "base", llama: "Base" },
  { name: "Arbitrum", zerion: "arbitrum", llama: "Arbitrum" },
  { name: "OP Mainnet", zerion: "optimism", llama: "OP Mainnet" },
  { name: "Polygon", zerion: "polygon", llama: "Polygon" },
  { name: "BSC", zerion: "binance-smart-chain", llama: "BSC" },
  { name: "Berachain", zerion: "berachain", llama: "Berachain" },
  { name: "Hyperliquid", zerion: "hyperevm", llama: "Hyperliquid L1" },
]

const addresses = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "0xb8c2C29ee19D8307cb7255e1Cd9CbDE883A267d5"]

const key = process.env.ZERION_API_KEY
if (!key) throw new Error("ZERION_API_KEY mancante in .env.local")
const auth = "Basic " + Buffer.from(key + ":").toString("base64")

type Cell = { wallet: number; defi: number }
const matrix = new Map<string, Cell>(CHAINS.map((c) => [c.name, { wallet: 0, defi: 0 }]))

for (const a of addresses) {
  const t0 = Date.now()
  const qs = new URLSearchParams({
    "filter[positions]": "no_filter",
    "filter[trash]": "only_non_trash",
    "filter[chain_ids]": CHAINS.map((c) => c.zerion).join(","),
    currency: "usd",
  })
  const res = await fetch(`https://api.zerion.io/v1/wallets/${a}/positions/?${qs}`, { headers: { authorization: auth } })
  const json = (await res.json()) as { data?: { attributes: { position_type: string }; relationships: { chain: { data: { id: string } } } }[] }
  console.log(`Zerion ${a.slice(0, 6)}… → ${res.status} in ${Date.now() - t0} ms, ${json.data?.length ?? 0} posizioni`)
  for (const p of json.data ?? []) {
    const c = CHAINS.find((x) => x.zerion === p.relationships.chain.data.id)
    if (!c) continue
    const cell = matrix.get(c.name)!
    if (p.attributes.position_type === "wallet") cell.wallet++
    else cell.defi++
  }
}

const t1 = Date.now()
const pools = (await (await fetch("https://yields.llama.fi/pools")).json()) as { data: { chain: string }[] }
console.log(`DefiLlama pools → ${pools.data.length} pool in ${Date.now() - t1} ms\n`)

console.table(
  CHAINS.map((c) => ({
    chain: c.name,
    "saldi (Zerion)": matrix.get(c.name)!.wallet,
    "posizioni DeFi (Zerion)": matrix.get(c.name)!.defi,
    "pool DefiLlama": pools.data.filter((p) => p.chain === c.llama).length,
  }))
)
