import "server-only"
import { CHAINS, chainByLlama, chainBySlug, normalizeAddress, tokenKey, type ChainSlug } from "@/lib/chains"
import { cached, cacheGet, cacheSet, TTL } from "@/lib/cache"
import { fetchWithRetry } from "@/lib/http"
import type { LlamaPool, ProtocolMeta } from "@/lib/domain/opportunities"

const POOLS_URL = "https://yields.llama.fi/pools"
const PROTOCOLS_URL = "https://api.llama.fi/protocols"
const PRICES_URL = "https://coins.llama.fi/prices/current/"
/** Le liste complete pesano ~10 MB: diamo più margine degli 8 s standard. */
const BULK_TIMEOUT = 25_000

type PoolsByChain = { fetchedAt: string; pools: LlamaPool[] }

const poolsKey = (slug: ChainSlug) => `pools:v1:${slug}`

let refreshing: Promise<void> | null = null

/** Scarica tutte le pool una volta e salva una chiave per chain (limite Upstash 10 MB per richiesta). */
export async function refreshPools(): Promise<void> {
  if (refreshing) return refreshing
  refreshing = (async () => {
    const res = await fetchWithRetry("DefiLlama Yields", POOLS_URL, { timeoutMs: BULK_TIMEOUT })
    const json = (await res.json()) as { data: LlamaPool[] }
    const fetchedAt = new Date().toISOString()
    const groups = new Map<ChainSlug, LlamaPool[]>(CHAINS.map((c) => [c.slug, []]))
    for (const p of json.data) {
      const c = chainByLlama(p.chain)
      if (!c) continue
      groups.get(c.slug)!.push({
        pool: p.pool,
        chain: p.chain,
        project: p.project,
        symbol: p.symbol,
        tvlUsd: p.tvlUsd,
        apyBase: p.apyBase,
        apyReward: p.apyReward,
        apy: p.apy,
        apyMean30d: p.apyMean30d,
        ilRisk: p.ilRisk,
        exposure: p.exposure,
        outlier: p.outlier,
        underlyingTokens: p.underlyingTokens?.map((u) => u?.toLowerCase()) ?? null,
        poolMeta: p.poolMeta,
      })
    }
    await Promise.all([...groups].map(([slug, pools]) => cacheSet(poolsKey(slug), { fetchedAt, pools } satisfies PoolsByChain, TTL.pools)))
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

export async function getPools(slug: ChainSlug): Promise<PoolsByChain> {
  const hit = await cacheGet<PoolsByChain>(poolsKey(slug))
  if (hit) return hit
  await refreshPools()
  return (await cacheGet<PoolsByChain>(poolsKey(slug))) ?? { fetchedAt: new Date().toISOString(), pools: [] }
}

export async function getProtocols(): Promise<Record<string, ProtocolMeta>> {
  return cached("protocols:v1", TTL.protocols, async () => {
    const res = await fetchWithRetry("DefiLlama", PROTOCOLS_URL, { timeoutMs: BULK_TIMEOUT })
    const list = (await res.json()) as { slug: string; name: string; url?: string; listedAt?: number; category?: string }[]
    const out: Record<string, ProtocolMeta> = {}
    for (const p of list) out[p.slug] = { name: p.name, url: p.url || null, listedAt: p.listedAt ?? null, category: p.category ?? null }
    return out
  })
}

export type Price = { price: number; symbol: string; decimals: number; confidence: number }

/** Prezzi correnti da DefiLlama, unica fonte di prezzo. Chiave = tokenKey. */
export async function getPrices(tokens: { chain: ChainSlug; address: string | null }[]): Promise<Map<string, Price>> {
  const out = new Map<string, Price>()
  const missing: { key: string; coin: string }[] = []
  const seen = new Set<string>()
  for (const t of tokens) {
    const key = tokenKey(t.chain, t.address)
    if (seen.has(key)) continue
    seen.add(key)
    const hit = await cacheGet<Price | 0>(`price:v1:${key}`)
    if (hit === 0) continue
    if (hit) out.set(key, hit)
    else missing.push({ key, coin: `${chainBySlug(t.chain).llamaPrices}:${normalizeAddress(t.chain, t.address)}` })
  }
  const chunks: (typeof missing)[] = []
  for (let i = 0; i < missing.length; i += 60) chunks.push(missing.slice(i, i + 60))
  await Promise.all(
    chunks.map(async (chunk) => {
      const res = await fetchWithRetry("DefiLlama Prices", PRICES_URL + chunk.map((c) => c.coin).join(","))
      const json = (await res.json()) as { coins: Record<string, Price> }
      for (const c of chunk) {
        const p = json.coins[c.coin]
        if (p && p.price > 0) {
          const v = { price: p.price, symbol: p.symbol, decimals: p.decimals, confidence: p.confidence ?? 1 }
          out.set(c.key, v)
          await cacheSet(`price:v1:${c.key}`, v, TTL.prices)
        } else {
          // anche l'assenza di prezzo va in cache: evita di richiedere lo spam ogni volta
          await cacheSet(`price:v1:${c.key}`, 0, TTL.prices)
        }
      }
    })
  )
  return out
}
