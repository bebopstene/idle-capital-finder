import { joinAddresses, type ChainSlug } from "@/lib/chains"
import type { Opportunity, RiskMax } from "@/lib/types"
import { allowedBy, riskLevel, riskRank, riskSignals } from "@/lib/domain/risk"

/** Pool sotto questo TVL non vengono proposte affatto (rumore, APY irrealistiche). */
export const MIN_POOL_TVL_USD = 1_000_000
export const MAX_OPPORTUNITIES = 3

export type LlamaPool = {
  pool: string
  chain: string
  project: string
  symbol: string
  tvlUsd: number
  apyBase: number | null
  apyReward: number | null
  apy: number | null
  apyMean30d: number | null
  ilRisk?: string | null
  exposure?: string | null
  outlier?: boolean
  underlyingTokens?: string[] | null
  poolMeta?: string | null
}

export type ProtocolMeta = { name: string; url: string | null; listedAt: number | null; category: string | null }

const KIND: Record<string, string> = {
  Lending: "Lending",
  "Liquid Staking": "Staking",
  "Liquid Restaking": "Restaking",
  Dexs: "LP",
  Dexes: "LP",
  "Yield Aggregator": "Vault",
  Yield: "Vault",
  CDP: "CDP",
  Farm: "Farm",
  "Basis Trading": "Basis trading",
  RWA: "RWA",
}

export function toOpportunity(
  p: LlamaPool,
  meta: ProtocolMeta | undefined,
  key: string,
  chain: ChainSlug,
  fetchedAt: string,
  now = Date.now()
): Opportunity {
  const apyBase = Math.max(0, p.apyBase ?? 0)
  const apyReward = Math.max(0, p.apyReward ?? 0)
  const signals = riskSignals({ ...p, listedAt: meta?.listedAt ?? null, category: meta?.category ?? null }, now)
  const kind = (meta?.category && KIND[meta.category]) || meta?.category || "Pool"
  return {
    id: p.pool,
    tokenKey: key,
    chain,
    protocol: meta?.name ?? p.project,
    project: p.project,
    kind: p.poolMeta ? `${kind} · ${p.poolMeta}` : kind,
    symbol: p.symbol,
    apyBase,
    apyReward,
    apyMean30d: p.apyMean30d ?? null,
    apyTotal: p.apyMean30d != null && p.apyMean30d > 0 ? p.apyMean30d : apyBase + apyReward,
    tvlUsd: p.tvlUsd,
    risk: riskLevel(signals),
    signals,
    url: meta?.url || `https://defillama.com/yields/pool/${p.pool}`,
    source: "defillama",
    fetchedAt,
  }
}

/** Pool della stessa chain il cui `underlyingTokens` contiene l'indirizzo (join per indirizzo, mai per simbolo). */
export function matchPools(pools: LlamaPool[], chain: ChainSlug, address: string): LlamaPool[] {
  const wanted = new Set(joinAddresses(chain, address))
  return pools.filter(
    (p) =>
      !p.outlier &&
      p.tvlUsd >= MIN_POOL_TVL_USD &&
      ((p.apyBase ?? 0) + (p.apyReward ?? 0) > 0 || (p.apyMean30d ?? 0) > 0) &&
      (p.underlyingTokens ?? []).some((u) => u && wanted.has(u.toLowerCase()))
  )
}

export function sortOpportunities(ops: Opportunity[]): Opportunity[] {
  return [...ops].sort((a, b) => riskRank[a.risk] - riskRank[b.risk] || b.apyBase - a.apyBase || b.tvlUsd - a.tvlUsd)
}

/**
 * Candidati per un token: fino a 3 a rischio basso e fino a 3 a rischio medio
 * (una pool per protocollo, la migliore). Il client filtra col rischio massimo.
 */
export function pickCandidates(ops: Opportunity[]): Opportunity[] {
  const sorted = sortOpportunities(ops.filter((o) => o.risk !== "Alto"))
  const seen = new Set<string>()
  const low: Opportunity[] = []
  const mid: Opportunity[] = []
  for (const o of sorted) {
    const k = `${o.risk}|${o.project}`
    if (seen.has(k)) continue
    seen.add(k)
    if (o.risk === "Basso" && low.length < MAX_OPPORTUNITIES) low.push(o)
    if (o.risk === "Medio" && mid.length < MAX_OPPORTUNITIES) mid.push(o)
  }
  return [...low, ...mid]
}

/** Fino a 3 opportunità ammesse dal filtro, ordinate per rischio e APY base. */
export function opportunitiesFor(candidates: Opportunity[] | undefined, riskMax: RiskMax): Opportunity[] {
  return sortOpportunities((candidates ?? []).filter((o) => allowedBy(o.risk, riskMax))).slice(0, MAX_OPPORTUNITIES)
}

/** Intervallo min-max di valore × APY sulle pool ammesse. null = "n/d". */
export function yieldRange(valueUsd: number, ops: Opportunity[]): [number, number] | null {
  if (ops.length === 0) return null
  const apys = ops.map((o) => o.apyTotal)
  return [(valueUsd * Math.min(...apys)) / 100, (valueUsd * Math.max(...apys)) / 100]
}
