import { describe, expect, it } from "vitest"
import { classify, gasWarning, isIdle } from "@/lib/domain/classify"
import { riskLevel, riskSignals, SIGNAL_TEXT } from "@/lib/domain/risk"
import { matchPools, opportunitiesFor, pickCandidates, toOpportunity, yieldRange, type LlamaPool } from "@/lib/domain/opportunities"
import { summarize } from "@/lib/domain/summary"
import { addSeries, anchorTo, changeOf, restSeries, sumSeries, valueAt } from "@/lib/domain/history"
import { tokenKey, ZERO } from "@/lib/chains"
import type { Balance, Opportunity } from "@/lib/types"

const NOW = Date.UTC(2026, 10, 4) // 4 nov 2026
const yearsAgo = (y: number) => NOW / 1000 - y * 365 * 24 * 3600

describe("classify", () => {
  it("stablecoin con prezzo vicino a 1", () => {
    expect(classify({ symbol: "USDC", priceUsd: 0.9999 })).toBe("stable")
    expect(classify({ symbol: "HONEY", priceUsd: 1.001 })).toBe("stable")
  })
  it("una 'stable' sganciata dal dollaro non è ferma", () => {
    expect(classify({ symbol: "USDC", priceUsd: 0.4 })).toBe("altcoin")
  })
  it("blue chip, già a rendimento, altcoin", () => {
    expect(classify({ symbol: "ETH", priceUsd: 2300 })).toBe("bluechip")
    expect(classify({ symbol: "WBTC", priceUsd: 70000 })).toBe("bluechip")
    expect(classify({ symbol: "stETH", priceUsd: 2300 })).toBe("yielding")
    expect(classify({ symbol: "aBasUSDC", priceUsd: 1 })).toBe("yielding")
    expect(classify({ symbol: "sDAI", priceUsd: 1.15 })).toBe("yielding")
    expect(classify({ symbol: "ARB", priceUsd: 0.4 })).toBe("altcoin")
    expect(classify({ symbol: "BERA", priceUsd: 0.13 })).toBe("altcoin")
  })
  it("isIdle: stable/blue chip ≥ 1 USD", () => {
    expect(isIdle({ category: "stable", valueUsd: 50 })).toBe(true)
    expect(isIdle({ category: "bluechip", valueUsd: 0.5 })).toBe(false)
    expect(isIdle({ category: "yielding", valueUsd: 5000 })).toBe(false)
    expect(isIdle({ category: "altcoin", valueUsd: 5000 })).toBe(false)
  })
})

describe("avviso gas", () => {
  it("sotto 100 USD", () => {
    expect(gasWarning(99.99)).toBe(true)
    expect(gasWarning(100)).toBe(false)
  })
})

describe("scoring del rischio", () => {
  const safe = { tvlUsd: 500e6, ilRisk: "no", exposure: "single", apyBase: 4, apyReward: 0, listedAt: yearsAgo(3) }
  it("0 segnali = Basso", () => {
    expect(riskSignals(safe, NOW)).toEqual([])
    expect(riskLevel(riskSignals(safe, NOW))).toBe("Basso")
  })
  it("ogni segnale sale di un livello", () => {
    expect(riskSignals({ ...safe, tvlUsd: 5e6 }, NOW)).toEqual([SIGNAL_TEXT.tvl])
    expect(riskLevel(riskSignals({ ...safe, tvlUsd: 5e6 }, NOW))).toBe("Medio")
    expect(riskLevel(riskSignals({ ...safe, tvlUsd: 5e6, ilRisk: "yes", exposure: "multi" }, NOW))).toBe("Alto")
  })
  it("reward oltre il 50% dell'APY", () => {
    expect(riskSignals({ ...safe, apyBase: 2, apyReward: 2.1 }, NOW)).toEqual([SIGNAL_TEXT.reward])
    expect(riskSignals({ ...safe, apyBase: 2, apyReward: 2 }, NOW)).toEqual([])
    expect(riskSignals({ ...safe, apyBase: null, apyReward: 3 }, NOW)).toEqual([SIGNAL_TEXT.reward])
  })
  it("categorie con controparte off-chain o derivati", () => {
    expect(riskSignals({ ...safe, category: "RWA" }, NOW)).toEqual([SIGNAL_TEXT.complex])
    expect(riskSignals({ ...safe, category: "Lending" }, NOW)).toEqual([])
  })
  it("protocollo listato da meno di 12 mesi", () => {
    expect(riskSignals({ ...safe, listedAt: yearsAgo(0.5) }, NOW)).toEqual([SIGNAL_TEXT.young])
    expect(riskSignals({ ...safe, listedAt: null }, NOW)).toEqual([])
  })
})

const pool = (p: Partial<LlamaPool>): LlamaPool => ({
  pool: Math.random().toString(36).slice(2),
  chain: "Base",
  project: "aave-v3",
  symbol: "USDC",
  tvlUsd: 100e6,
  apyBase: 4,
  apyReward: 0,
  apy: 4,
  apyMean30d: null,
  ilRisk: "no",
  exposure: "single",
  outlier: false,
  underlyingTokens: ["0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"],
  ...p,
})

const USDC_BASE = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"
const op = (o: Partial<Opportunity>): Opportunity => ({
  id: Math.random().toString(36),
  tokenKey: "8453:x",
  chain: "base",
  protocol: "P",
  project: Math.random().toString(36),
  kind: "Lending",
  symbol: "USDC",
  apyBase: 4,
  apyReward: 0,
  apyMean30d: null,
  apyTotal: 4,
  tvlUsd: 1e8,
  risk: "Basso",
  signals: [],
  url: "#",
  source: "defillama",
  fetchedAt: "",
  ...o,
})

describe("join token ↔ pool", () => {
  it("per indirizzo e chain, mai per simbolo; esclude outlier", () => {
    const pools = [
      pool({}),
      pool({ underlyingTokens: ["0x0000000000000000000000000000000000000001"], symbol: "USDC" }),
      pool({ outlier: true }),
      pool({ tvlUsd: 10_000 }),
    ]
    expect(matchPools(pools, "base", USDC_BASE)).toHaveLength(1)
  })
  it("nativo ↔ wrapped", () => {
    const weth = "0x4200000000000000000000000000000000000006"
    expect(matchPools([pool({ underlyingTokens: [weth] })], "base", ZERO)).toHaveLength(1)
    expect(matchPools([pool({ underlyingTokens: [ZERO] })], "base", weth)).toHaveLength(1)
  })
  it("tokenKey in minuscolo, nativo = indirizzo zero", () => {
    expect(tokenKey("base", "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913")).toBe(`8453:${USDC_BASE}`)
    expect(tokenKey("polygon", "0x0000000000000000000000000000000000001010")).toBe(`137:${ZERO}`)
    expect(tokenKey("ethereum", null)).toBe(`1:${ZERO}`)
  })
  it("preferisce apyMean30d per il calcolo", () => {
    const o = toOpportunity(pool({ apyMean30d: 5.5, apyBase: 4, apyReward: 2 }), undefined, "k", "base", "", NOW)
    expect(o.apyTotal).toBe(5.5)
    expect(o.risk).toBe("Basso")
  })
})

describe("opportunità e yieldRange", () => {
  const cands = pickCandidates([
    op({ apyBase: 3, apyTotal: 3 }),
    op({ apyBase: 5, apyTotal: 5 }),
    op({ apyBase: 4, apyTotal: 4 }),
    op({ apyBase: 2, apyTotal: 2 }),
    op({ apyBase: 9, apyTotal: 9, risk: "Medio", signals: ["x"] }),
    op({ apyBase: 20, apyTotal: 20, risk: "Alto", signals: ["x", "y"] }),
  ])
  it("ordina per rischio poi APY base, max 3, mai Alto", () => {
    const low = opportunitiesFor(cands, "Basso")
    expect(low.map((o) => o.apyBase)).toEqual([5, 4, 3])
    const mid = opportunitiesFor(cands, "Medio")
    expect(mid.map((o) => o.apyBase)).toEqual([5, 4, 3])
    expect(cands.some((o) => o.risk === "Alto")).toBe(false)
  })
  it("solo Medio: n/d a rischio basso, intervallo a rischio medio", () => {
    const onlyMid = pickCandidates([op({ risk: "Medio", apyTotal: 6, signals: ["x"] })])
    expect(yieldRange(1000, opportunitiesFor(onlyMid, "Basso"))).toBeNull()
    expect(yieldRange(1000, opportunitiesFor(onlyMid, "Medio"))).toEqual([60, 60])
  })
  it("intervallo min-max di valore × APY", () => {
    expect(yieldRange(10_000, opportunitiesFor(cands, "Basso"))).toEqual([300, 500])
  })
})

describe("summarize", () => {
  const b = (o: Partial<Balance>): Balance => ({
    id: Math.random().toString(36),
    tokenKey: `8453:${USDC_BASE}`,
    chain: "base",
    address: USDC_BASE,
    wallet: "w1",
    symbol: "USDC",
    name: "USDC",
    quantity: 1,
    priceUsd: 1,
    valueUsd: 1000,
    category: "stable",
    source: "zerion",
    fetchedAt: "",
    ...o,
  })
  const usdc = b({ id: "usdc" })
  const steth = b({ id: "steth", tokenKey: "1:steth", category: "yielding", valueUsd: 2000 })
  const arb = b({ id: "arb", tokenKey: "42161:arb", category: "altcoin", valueUsd: 500 })
  const opps = { [`8453:${USDC_BASE}`]: [op({ apyTotal: 4 }), op({ apyTotal: 6 })] }

  it("fermo, al lavoro, altro e intervallo", () => {
    const s = summarize([usdc, steth, arb], [], new Set(), "Basso", opps)
    expect(s).toMatchObject({ total: 3500, idle: 1000, working: 2000, other: 500, yieldLo: 40, yieldHi: 60, unpriced: 0 })
  })
  it("'Lo tengo' toglie l'asset dal conto subito", () => {
    const s = summarize([usdc, steth, arb], [], new Set(["usdc"]), "Basso", opps)
    expect(s.idle).toBe(0)
    expect(s.other).toBe(1500)
    expect(s.hasRange).toBe(false)
  })
  it("asset fermo senza opportunità conta come n/d", () => {
    const s = summarize([b({ id: "x", tokenKey: "1:none" })], [], new Set(), "Basso", {})
    expect(s.unpriced).toBe(1)
    expect(s.hasRange).toBe(false)
  })
})

describe("storico del valore", () => {
  it("somma i wallet sulla griglia della serie più lunga, 0 prima del primo punto", () => {
    const a: [number, number][] = [[1, 10], [2, 20], [3, 30]]
    const b: [number, number][] = [[2, 5], [3, 7]]
    expect(sumSeries([a, b])).toEqual([[1, 10], [2, 25], [3, 37]])
  })
  it("con timestamp sfasati usa l'ultimo valore noto", () => {
    expect(sumSeries([[[10, 1], [20, 2], [30, 3]], [[15, 100], [25, 200]]])).toEqual([[10, 1], [20, 102], [30, 203]])
  })
  it("ignora le serie vuote", () => {
    expect(sumSeries([[], [[1, 4]]])).toEqual([[1, 4]])
    expect(sumSeries([])).toEqual([])
  })
  it("variazione assoluta e percentuale", () => {
    expect(changeOf([[1, 100], [2, 90], [3, 120]])).toEqual({ abs: 20, pct: 20 })
    expect(changeOf([[1, 100], [2, 90], [3, 120]], 1)).toEqual({ abs: -10, pct: -10 })
    expect(changeOf([[1, 0], [2, 5]]).pct).toBeNull()
    expect(changeOf([[1, 5]])).toEqual({ abs: 0, pct: null })
  })
})

describe("Hyperliquid (HyperEVM)", () => {
  it("HYPE nativo e WHYPE si uniscono per le pool", async () => {
    const { joinAddresses } = await import("@/lib/chains")
    expect(tokenKey("hyperliquid", null)).toBe(`999:${ZERO}`)
    expect(joinAddresses("hyperliquid", ZERO)).toEqual([ZERO, "0x5555555555555555555555555555555555555555"])
  })
  it("HYPE è bluechip, kHYPE rende già, USDT0 è stable", () => {
    expect(classify({ symbol: "HYPE", priceUsd: 83 })).toBe("bluechip")
    expect(classify({ symbol: "kHYPE", priceUsd: 84 })).toBe("yielding")
    expect(classify({ symbol: "USDT0", priceUsd: 1 })).toBe("stable")
  })
})

describe("storico ricostruito (DeFi, HyperEVM)", () => {
  const prices = new Map<string, [number, number][]>([
    ["hyperliquid:0x0", [[100, 10], [200, 20]]],
    ["ethereum:0xusdc", [[100, 1], [200, 1]]],
  ])
  it("valueAt interpola tra i prezzi, ai bordi usa il bordo", () => {
    expect(valueAt([[100, 10], [200, 20]], 50)).toBe(10)
    expect(valueAt([[100, 10], [200, 20]], 150)).toBe(15)
    expect(valueAt([[100, 10], [200, 20]], 250)).toBe(20)
  })
  it("quantità × prezzi, con i prestiti in negativo; senza prezzi il token resta fuori", () => {
    const rest: [string, number][] = [["hyperliquid:0x0", 3], ["ethereum:0xusdc", -5], ["unknown:0x1", 100]]
    expect(restSeries([100, 200], rest, prices)).toEqual([[100, 25], [200, 55]])
  })
  it("somma allo storico Zerion e aggancia l'ultimo punto al totale", () => {
    const sum = addSeries([[100, 1000], [200, 900]], [[100, 25], [200, 55]])
    expect(sum).toEqual([[100, 1025], [200, 955]])
    expect(anchorTo(sum, 1000)).toEqual([[100, 1070], [200, 1000]])
    expect(anchorTo([[1, 10], [2, 100]], 5)).toEqual([[1, 0], [2, 5]])
  })
})
