// chainMap: chainId ↔ slug Zerion ↔ nome DefiLlama (pool e prezzi) ↔ RPC Alchemy.
// Le 8 chain dell'MVP (PRD §4). Hyperliquid = HyperEVM (chain 999); HyperCore non è EVM e non è letto.

export type ChainSlug = "ethereum" | "base" | "arbitrum" | "optimism" | "polygon" | "bsc" | "berachain" | "hyperliquid"

export type ChainInfo = {
  slug: ChainSlug
  name: string
  short: string
  chainId: number
  /** id della chain in Zerion (`relationships.chain.data.id`) */
  zerion: string
  /** campo `chain` in yields.llama.fi/pools */
  llamaPools: string
  /** prefisso in coins.llama.fi/prices/current/{prefix}:{address} */
  llamaPrices: string
  /** sottodominio Alchemy: https://{alchemy}.g.alchemy.com/v2/{key} */
  alchemy: string
  /** token wrapped del nativo, per il join nativo ↔ wrapped con le pool */
  wrappedNative: string
  nativeSymbol: string
  /** false se lo storico Zerion (/charts) non copre la chain: restituisce 0 (HyperEVM, nov 2026) */
  zerionChart?: false
}

export const ZERO = "0x0000000000000000000000000000000000000000"

export const CHAINS: ChainInfo[] = [
  { slug: "ethereum", name: "Ethereum", short: "Eth", chainId: 1, zerion: "ethereum", llamaPools: "Ethereum", llamaPrices: "ethereum", alchemy: "eth-mainnet", wrappedNative: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", nativeSymbol: "ETH" },
  { slug: "base", name: "Base", short: "Base", chainId: 8453, zerion: "base", llamaPools: "Base", llamaPrices: "base", alchemy: "base-mainnet", wrappedNative: "0x4200000000000000000000000000000000000006", nativeSymbol: "ETH" },
  { slug: "arbitrum", name: "Arbitrum", short: "Arb", chainId: 42161, zerion: "arbitrum", llamaPools: "Arbitrum", llamaPrices: "arbitrum", alchemy: "arb-mainnet", wrappedNative: "0x82af49447d8a07e3bd95bd0d56f35241523fbab1", nativeSymbol: "ETH" },
  { slug: "optimism", name: "OP Mainnet", short: "OP", chainId: 10, zerion: "optimism", llamaPools: "OP Mainnet", llamaPrices: "optimism", alchemy: "opt-mainnet", wrappedNative: "0x4200000000000000000000000000000000000006", nativeSymbol: "ETH" },
  { slug: "polygon", name: "Polygon", short: "Pol", chainId: 137, zerion: "polygon", llamaPools: "Polygon", llamaPrices: "polygon", alchemy: "polygon-mainnet", wrappedNative: "0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270", nativeSymbol: "POL" },
  { slug: "bsc", name: "BSC", short: "BSC", chainId: 56, zerion: "binance-smart-chain", llamaPools: "BSC", llamaPrices: "bsc", alchemy: "bnb-mainnet", wrappedNative: "0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c", nativeSymbol: "BNB" },
  { slug: "berachain", name: "Berachain", short: "Bera", chainId: 80094, zerion: "berachain", llamaPools: "Berachain", llamaPrices: "berachain", alchemy: "berachain-mainnet", wrappedNative: "0x6969696969696969696969696969696969696969", nativeSymbol: "BERA" },
  { slug: "hyperliquid", name: "Hyperliquid", short: "HL", chainId: 999, zerion: "hyperevm", llamaPools: "Hyperliquid L1", llamaPrices: "hyperliquid", alchemy: "hyperliquid-mainnet", wrappedNative: "0x5555555555555555555555555555555555555555", nativeSymbol: "HYPE", zerionChart: false },
]

export const CHAIN_SLUGS = CHAINS.map((c) => c.slug)
export const CHART_CHAINS = CHAINS.filter((c) => c.zerionChart !== false)

const bySlug = new Map(CHAINS.map((c) => [c.slug, c]))
const byId = new Map(CHAINS.map((c) => [c.chainId, c]))
const byZerion = new Map(CHAINS.map((c) => [c.zerion, c]))
const byLlama = new Map(CHAINS.map((c) => [c.llamaPools, c]))

export const chainBySlug = (s: ChainSlug) => bySlug.get(s)!
export const chainById = (id: number) => byId.get(id)
export const chainByZerion = (id: string) => byZerion.get(id)
export const chainByLlama = (name: string) => byLlama.get(name)

/** Alcuni nativi hanno un indirizzo "finto" (es. POL su Polygon): li riportiamo all'indirizzo zero. */
const NATIVE_ALIASES: Partial<Record<ChainSlug, string[]>> = {
  polygon: ["0x0000000000000000000000000000000000001010"],
  ethereum: ["0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee"],
}

export function normalizeAddress(chain: ChainSlug, address: string | null | undefined): string {
  if (!address) return ZERO
  const a = address.toLowerCase()
  if (NATIVE_ALIASES[chain]?.includes(a)) return ZERO
  return a
}

/** tokenKey = "{chainId}:{address lowercase}", nativo = indirizzo zero. */
export function tokenKey(chain: ChainSlug, address: string | null | undefined): string {
  return `${chainBySlug(chain).chainId}:${normalizeAddress(chain, address)}`
}

export function parseTokenKey(key: string): { chain: ChainInfo; address: string } | null {
  const [id, address] = key.split(":")
  const chain = chainById(Number(id))
  if (!chain || !/^0x[0-9a-f]{40}$/.test(address ?? "")) return null
  return { chain, address }
}

/** Indirizzi equivalenti per il join con le pool (nativo ↔ wrapped). */
export function joinAddresses(chain: ChainSlug, address: string): string[] {
  const c = chainBySlug(chain)
  const a = normalizeAddress(chain, address)
  if (a === ZERO || a === c.wrappedNative) return [ZERO, c.wrappedNative]
  return [a]
}
