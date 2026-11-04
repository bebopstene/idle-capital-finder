import { CHAINS, type ChainSlug } from "@/lib/chains"
import type { Balance, Opportunity, Position, RiskMax } from "@/lib/types"
import { isIdle } from "@/lib/domain/classify"
import { opportunitiesFor, yieldRange } from "@/lib/domain/opportunities"

export type Summary = {
  total: number
  working: number
  idle: number
  other: number
  idleBalances: Balance[]
  yieldLo: number
  yieldHi: number
  /** asset fermi senza opportunità ammesse dal filtro */
  unpriced: number
  /** almeno un asset fermo ha un intervallo */
  hasRange: boolean
}

/** Valore netto di una posizione: i prestiti sottraggono. */
export const positionValue = (p: Position) => (p.isDebt ? -p.valueUsd : p.valueUsd)

export function summarize(
  balances: Balance[],
  positions: Position[],
  kept: Set<string>,
  riskMax: RiskMax,
  opps: Record<string, Opportunity[]>
): Summary {
  const posTotal = positions.reduce((s, p) => s + positionValue(p), 0)
  const total = balances.reduce((s, t) => s + t.valueUsd, 0) + posTotal
  const idleBalances = balances.filter((t) => isIdle(t) && !kept.has(t.id)).sort((a, b) => b.valueUsd - a.valueUsd)
  const idle = idleBalances.reduce((s, t) => s + t.valueUsd, 0)
  const working = balances.filter((t) => t.category === "yielding").reduce((s, t) => s + t.valueUsd, 0) + Math.max(0, posTotal)
  const other = Math.max(0, total - idle - working)
  let lo = 0
  let hi = 0
  let unpriced = 0
  let hasRange = false
  for (const t of idleBalances) {
    const r = yieldRange(t.valueUsd, opportunitiesFor(opps[t.tokenKey], riskMax))
    if (r) {
      lo += r[0]
      hi += r[1]
      hasRange = true
    } else unpriced++
  }
  return { total, working, idle, other, idleBalances, yieldLo: lo, yieldHi: hi, unpriced, hasRange }
}

export type ChainRow = { chain: ChainSlug; name: string; parts: Record<string, number>; total: number }

/** Barre per chain segmentate per wallet. */
export function byChain(balances: Balance[], positions: Position[], wallets: string[]): ChainRow[] {
  const rows = CHAINS.map((c) => {
    const parts: Record<string, number> = Object.fromEntries(wallets.map((w) => [w, 0]))
    for (const t of balances) if (t.chain === c.slug) parts[t.wallet] = (parts[t.wallet] ?? 0) + t.valueUsd
    for (const p of positions) if (p.chain === c.slug) parts[p.wallet] = (parts[p.wallet] ?? 0) + positionValue(p)
    for (const k of Object.keys(parts)) parts[k] = Math.max(0, parts[k])
    const total = Object.values(parts).reduce((s, v) => s + v, 0)
    return { chain: c.slug, name: c.name, parts, total }
  })
  return rows.filter((r) => r.total > 0).sort((a, b) => b.total - a.total)
}
