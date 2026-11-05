import type { Category } from "@/lib/types"

/** Soglie del PRD §5. Da tarare con lo spike: tenerle qui, in un solo posto. */
export const MIN_USD = 1
export const GAS_WARNING_USD = 100

const STABLES = new Set(
  [
    "USDC", "USDC.E", "USDBC", "USDT", "USDT0", "USDT.E", "DAI", "DAI.E", "USDS", "FRAX", "LUSD", "GHO", "CRVUSD",
    "PYUSD", "FDUSD", "TUSD", "BUSD", "USD1", "RLUSD", "USDE", "HONEY", "NECT", "USDA", "DOLA", "MIM", "SUSD", "EURC",
    "USDHL", "USDH", "FEUSD", "USDXL",
  ].map((s) => s.toUpperCase())
)

const BLUECHIPS = new Set(["ETH", "WETH", "WBTC", "CBBTC", "BTCB", "TBTC", "BNB", "WBNB", "HYPE", "WHYPE", "UBTC", "UETH"])

/** Lista curata (~30) di token che già maturano rendimento tenendoli in wallet. */
export const YIELDING = new Set(
  [
    "stETH", "wstETH", "rETH", "cbETH", "weETH", "eETH", "ezETH", "rsETH", "osETH", "mETH", "ankrETH", "sfrxETH", "swETH",
    "ETHx", "sDAI", "sUSDS", "sUSDe", "sFRAX", "scrvUSD", "sUSDa", "stUSR", "syrupUSDC", "stkAAVE", "slisBNB", "BNBx",
    "stBNB", "asBNB", "MaticX", "stMATIC", "iBGT", "iBERA", "wgBERA", "sNECT", "stkGHO", "savUSD",
    "kHYPE", "stHYPE", "wstHYPE", "LHYPE", "beHYPE", "hbHYPE", "mHYPE", "vkHYPE",
  ].map((s) => s.toUpperCase())
)

export type ClassifyInput = {
  symbol: string
  priceUsd: number
  verified?: boolean
}

/**
 * Categoria di un token in wallet. Le liste sono per simbolo, ma una stablecoin deve
 * anche avere un prezzo vicino a 1 USD: un "USDC" falso senza prezzo DefiLlama
 * non arriva mai qui, uno con prezzo sbagliato finisce in "altcoin".
 */
export function classify({ symbol, priceUsd }: ClassifyInput): Category {
  const s = symbol.trim().toUpperCase()
  if (YIELDING.has(s) || /^A(ETH|BAS|ARB|OPT|POL|BNB)?(USDC|USDT|DAI|WETH|WBTC|GHO)$/.test(s)) return "yielding"
  if (STABLES.has(s)) return Math.abs(priceUsd - 1) <= 0.05 || s === "EURC" ? "stable" : "altcoin"
  if (BLUECHIPS.has(s)) return "bluechip"
  return "altcoin"
}

/** Capitale fermo: stable o blue chip, ≥ MIN_USD. Non dipende dalle opportunità. */
export function isIdle(t: { category: Category; valueUsd: number }): boolean {
  return (t.category === "stable" || t.category === "bluechip") && t.valueUsd >= MIN_USD
}

export function gasWarning(valueUsd: number): boolean {
  return valueUsd < GAS_WARNING_USD
}
