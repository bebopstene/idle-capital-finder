import "server-only"
import { CHAINS, CHAIN_SLUGS, chainBySlug, parseTokenKey, tokenKey, type ChainSlug } from "@/lib/chains"
import { cached, TTL } from "@/lib/cache"
import { addressHash } from "@/lib/privacy"
import { getAlchemyBalances } from "@/lib/sources/alchemy"
import { getPools, getPrices, getProtocols } from "@/lib/sources/defillama"
import { getZerionPositions, MAX_CHART_FUNGIBLES, type ZerionPosition } from "@/lib/sources/zerion"
import { classify, isIdle, MIN_USD } from "@/lib/domain/classify"
import { matchPools, pickCandidates, toOpportunity } from "@/lib/domain/opportunities"
import { summarize } from "@/lib/domain/summary"
import type { Balance, ChainStatusMap, OpportunitiesBlock, Opportunity, Position, PositionType, SummaryBlock, Wallet, WalletBlock } from "@/lib/types"

const allStatus = (s: ChainStatusMap[ChainSlug]) => Object.fromEntries(CHAIN_SLUGS.map((c) => [c, s])) as ChainStatusMap

export const shortAddress = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

export function makeWallet(address: string, ens?: string): Wallet {
  return { address, ens, label: ens ?? shortAddress(address), hash: addressHash(address) }
}

function positionType(p: ZerionPosition, legs: number): PositionType {
  const m = (p.protocolModule ?? "").toLowerCase()
  // Prima il lending: Zerion raggruppa depositi dello stesso mercato, che non sono una LP.
  if (p.positionType === "loan" || m.includes("lend")) return "Lending"
  if (legs > 1 || m.includes("liquidity")) return "LP"
  if (p.positionType === "staked" || m.includes("stak")) return "Staking"
  if (p.positionType === "locked") return "Bloccato"
  if (p.positionType === "reward") return "Reward"
  return "Deposito"
}

/** Token ricostruiti con i prezzi storici, per wallet: oltre, il residuo va nell'aggancio al totale. */
export const MAX_REST = 30

async function fromZerion(wallet: Wallet, fetchedAt: string): Promise<WalletBlock> {
  const raw = await getZerionPositions(wallet.address)
  // Spike: lo spam spesso ha un prezzo DefiLlama (con confidence alta), quindi il prezzo
  // da solo non basta. Teniamo solo i token che Zerion marca come verificati.
  const inWallet = raw.filter((p) => p.positionType === "wallet" && p.verified && (p.valueUsd ?? 0) >= 0.5)
  const defi = raw.filter((p) => p.positionType !== "wallet" && (p.valueUsd ?? 0) > 0)
  const prices = await getPrices([...inWallet, ...defi].map((p) => ({ chain: p.chain, address: p.address })))

  const balances: Balance[] = []
  const byFungible = new Map<string, number>()
  const fungibleOf = new Map<string, string>() // balance id → fungibleId (solo chain con storico)
  for (const p of inWallet) {
    const key = tokenKey(p.chain, p.address)
    const price = prices.get(key)
    if (!price) continue // senza prezzo DefiLlama: escluso
    const valueUsd = p.quantity * price.price
    if (valueUsd < MIN_USD) continue
    if (p.fungibleId && chainBySlug(p.chain).zerionChart !== false) {
      byFungible.set(p.fungibleId, (byFungible.get(p.fungibleId) ?? 0) + valueUsd)
      fungibleOf.set(`${wallet.address}|${key}`, p.fungibleId)
    }
    balances.push({
      id: `${wallet.address}|${key}`,
      tokenKey: key,
      chain: p.chain,
      address: parseTokenKey(key)!.address,
      wallet: wallet.address,
      symbol: p.symbol,
      name: p.tokenName,
      quantity: p.quantity,
      priceUsd: price.price,
      valueUsd,
      category: classify({ symbol: p.symbol, priceUsd: price.price }),
      source: "zerion",
      fetchedAt,
    })
  }

  const groups = new Map<string, ZerionPosition[]>()
  for (const p of defi) {
    // Zerion mette deposito e prestito dello stesso token nello stesso gruppo (es. HyperLend):
    // li separiamo, altrimenti il debito verrebbe sommato al valore invece che sottratto.
    const g = `${p.groupId ?? p.id}|${p.positionType === "loan" ? "loan" : "asset"}`
    groups.set(g, [...(groups.get(g) ?? []), p])
  }
  const positions: Position[] = []
  for (const [g, items] of groups) {
    const first = items[0]
    const legs = items.map((p) => {
      const price = prices.get(tokenKey(p.chain, p.address))
      return { symbol: p.symbol, valueUsd: price ? p.quantity * price.price : (p.valueUsd ?? 0), debt: p.positionType === "loan" }
    })
    const debt = legs.every((l) => l.debt)
    const valueUsd = legs.reduce((s, l) => s + l.valueUsd, 0)
    if (valueUsd < MIN_USD) continue
    positions.push({
      id: `${wallet.address}|${g}`,
      protocol: first.protocol ?? "Protocollo",
      type: debt ? "Lending" : positionType(first, items.length),
      chain: first.chain,
      wallet: wallet.address,
      label: debt ? `Prestito ${items.map((i) => i.symbol).join(" + ")}` : first.name === "Asset" ? first.symbol : first.name,
      valueUsd,
      apy: null,
      legs: items.length > 1 ? legs.map(({ symbol, valueUsd }) => ({ symbol, valueUsd })) : undefined,
      isDebt: debt || undefined,
      source: "zerion",
      fetchedAt,
    })
  }
  positions.sort((a, b) => b.valueUsd - a.valueUsd)
  // I 25 token più pesanti coprono quasi tutto il valore (99,7% su vitalik.eth).
  const fungibleIds = [...byFungible].sort((a, b) => b[1] - a[1]).slice(0, MAX_CHART_FUNGIBLES).map(([id]) => id)

  // Quello che lo storico Zerion non vede: lo ricostruiamo con quantità attuali × prezzi storici.
  const covered = new Set(fungibleIds)
  const rest = new Map<string, { qty: number; usd: number }>()
  const addRest = (key: string, qty: number, usd: number) => {
    const r = rest.get(key) ?? { qty: 0, usd: 0 }
    rest.set(key, { qty: r.qty + qty, usd: r.usd + usd })
  }
  const coveredList: [string, number][] = []
  for (const b of balances) {
    const f = fungibleOf.get(b.id)
    if (!f || !covered.has(f)) addRest(b.tokenKey, b.quantity, b.valueUsd)
    else coveredList.push([b.tokenKey, b.quantity])
  }
  for (const p of defi) {
    const key = tokenKey(p.chain, p.address)
    const price = prices.get(key)
    if (!price) continue
    const sign = p.positionType === "loan" ? -1 : 1
    addRest(key, sign * p.quantity, sign * p.quantity * price.price)
  }
  const restList = [...rest]
    .filter(([, r]) => Math.abs(r.usd) >= MIN_USD)
    .sort((a, b) => Math.abs(b[1].usd) - Math.abs(a[1].usd))
    .slice(0, MAX_REST)
    .map(([k, r]) => [k, r.qty] as [string, number])
  return { type: "wallet", wallet, balances, positions, chainStatus: allStatus("ok"), fungibleIds, rest: restList, covered: coveredList.slice(0, MAX_REST * 2), source: "zerion", fetchedAt }
}

async function fromAlchemy(wallet: Wallet, fetchedAt: string): Promise<WalletBlock> {
  const { balances: raw, failed } = await getAlchemyBalances(wallet.address)
  const prices = await getPrices(raw.map((r) => ({ chain: r.chain, address: r.address })))
  const balances: Balance[] = []
  for (const r of raw) {
    const key = tokenKey(r.chain, r.address)
    const price = prices.get(key)
    if (!price) continue
    const quantity = Number(r.raw) / 10 ** price.decimals
    const valueUsd = quantity * price.price
    if (valueUsd < MIN_USD) continue
    balances.push({
      id: `${wallet.address}|${key}`,
      tokenKey: key,
      chain: r.chain,
      address: parseTokenKey(key)!.address,
      wallet: wallet.address,
      symbol: price.symbol,
      name: price.symbol,
      quantity,
      priceUsd: price.price,
      valueUsd,
      category: classify({ symbol: price.symbol, priceUsd: price.price }),
      source: "alchemy",
      fetchedAt,
    })
  }
  const chainStatus = Object.fromEntries(CHAINS.map((c) => [c.slug, failed.includes(c.slug) ? "error" : "partial"])) as ChainStatusMap
  return { type: "wallet", wallet, balances, positions: [], chainStatus, source: "alchemy", fetchedAt }
}

/** Saldi e posizioni di un wallet. Zerion → fallback Alchemy (solo saldi) → errore. Mai un throw. */
export async function loadWallet(wallet: Wallet): Promise<WalletBlock> {
  try {
    return await cached(`portfolio:v5:${wallet.hash}`, TTL.portfolio, async () => {
      const fetchedAt = new Date().toISOString()
      try {
        return await fromZerion(wallet, fetchedAt)
      } catch (e) {
        console.warn(`[portfolio] Zerion non disponibile per ${wallet.hash.slice(0, 8)}: ${(e as Error).message}`)
        const fb = await fromAlchemy(wallet, fetchedAt)
        if (Object.values(fb.chainStatus).every((s) => s === "error")) throw new Error("Nessuna fonte dati disponibile")
        return fb
      }
    })
  } catch (e) {
    return {
      type: "wallet",
      wallet,
      balances: [],
      positions: [],
      chainStatus: allStatus("error"),
      error: (e as Error).message,
      source: "zerion",
      fetchedAt: new Date().toISOString(),
    }
  }
}

/** Opportunità per un insieme di token (tokenKey). */
export async function loadOpportunities(keys: string[]): Promise<OpportunitiesBlock> {
  const fetchedAt = new Date().toISOString()
  const byToken: Record<string, Opportunity[]> = {}
  try {
    const protocols = await getProtocols()
    const byChain = new Map<ChainSlug, { key: string; address: string }[]>()
    for (const k of new Set(keys)) {
      const t = parseTokenKey(k)
      if (!t) continue
      byChain.set(t.chain.slug, [...(byChain.get(t.chain.slug) ?? []), { key: k, address: t.address }])
    }
    await Promise.all(
      [...byChain].map(async ([chain, tokens]) => {
        const { pools, fetchedAt: poolsAt } = await getPools(chain)
        for (const t of tokens) {
          const ops = matchPools(pools, chain, t.address).map((p) => toOpportunity(p, protocols[p.project], t.key, chain, poolsAt))
          byToken[t.key] = pickCandidates(ops)
        }
      })
    )
    return { type: "opportunities", byToken, fetchedAt }
  } catch (e) {
    return { type: "opportunities", byToken, fetchedAt, error: (e as Error).message }
  }
}

export function buildSummary(blocks: WalletBlock[], opps: OpportunitiesBlock, demo: boolean): SummaryBlock {
  const s = summarize(
    blocks.flatMap((b) => b.balances),
    blocks.flatMap((b) => b.positions),
    new Set(),
    "Basso",
    opps.byToken
  )
  return {
    type: "summary",
    totals: { totalUsd: s.total, workingUsd: s.working, idleUsd: s.idle, otherUsd: s.other },
    idleUsd: s.idle,
    yieldRange: s.hasRange ? [s.yieldLo, s.yieldHi] : null,
    fetchedAt: new Date().toISOString(),
    demo,
  }
}

export const idleKeys = (blocks: WalletBlock[]) => blocks.flatMap((b) => b.balances.filter(isIdle).map((t) => t.tokenKey))
