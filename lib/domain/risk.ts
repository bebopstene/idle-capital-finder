import type { Risk, RiskMax } from "@/lib/types"

export const TVL_LOW_USD = 10_000_000
export const REWARD_SHARE_MAX = 0.5
export const PROTOCOL_MIN_AGE_MONTHS = 12

export type PoolSignalsInput = {
  tvlUsd: number
  ilRisk?: string | null
  exposure?: string | null
  apyBase: number | null
  apyReward: number | null
  /** Unix timestamp (s) di listing su DefiLlama; proxy dichiarato dell'età */
  listedAt?: number | null
  /** categoria DefiLlama del protocollo */
  category?: string | null
}

/**
 * Categorie dove il rendimento dipende da una controparte off-chain o da una strategia
 * con leva/derivati. Aggiunta allo spike: senza, fondi RWA e basis trade risultavano "Basso".
 */
export const COMPLEX_CATEGORIES = new Set([
  "RWA",
  "RWA Lending",
  "Basis Trading",
  "CeDeFi",
  "Derivatives",
  "Leveraged Farming",
  "Cross Chain Bridge",
  "Bridge",
  "Onchain Capital Allocator",
  "Options",
  "Options Vault",
  "Synthetics",
  "Insurance",
  "Prediction Market",
])

export const SIGNAL_TEXT = {
  tvl: "TVL sotto 10 M USD",
  il: "Rischio di impermanent loss",
  reward: "Oltre metà dell'APY è pagata in token del protocollo",
  young: "Protocollo su DefiLlama da meno di 12 mesi",
  complex: "Strategia con controparte off-chain, leva o derivati",
} as const

/** Segnali scattati per una pool. Ogni segnale alza il rischio di un livello. */
export function riskSignals(p: PoolSignalsInput, now = Date.now()): string[] {
  const out: string[] = []
  if (p.tvlUsd < TVL_LOW_USD) out.push(SIGNAL_TEXT.tvl)
  if (p.ilRisk === "yes" || (p.exposure != null && p.exposure !== "single")) out.push(SIGNAL_TEXT.il)
  const base = Math.max(0, p.apyBase ?? 0)
  const reward = Math.max(0, p.apyReward ?? 0)
  if (base + reward > 0 && reward / (base + reward) > REWARD_SHARE_MAX) out.push(SIGNAL_TEXT.reward)
  if (p.listedAt != null) {
    const ageMonths = (now / 1000 - p.listedAt) / (30.44 * 24 * 3600)
    if (ageMonths < PROTOCOL_MIN_AGE_MONTHS) out.push(SIGNAL_TEXT.young)
  }
  if (p.category && COMPLEX_CATEGORIES.has(p.category)) out.push(SIGNAL_TEXT.complex)
  return out
}

/** 0 segnali = Basso, 1 = Medio, 2+ = Alto. */
export function riskLevel(signals: string[]): Risk {
  if (signals.length === 0) return "Basso"
  if (signals.length === 1) return "Medio"
  return "Alto"
}

export const riskRank: Record<Risk, number> = { Basso: 0, Medio: 1, Alto: 2 }

export function allowedBy(risk: Risk, max: RiskMax): boolean {
  return riskRank[risk] <= riskRank[max]
}
