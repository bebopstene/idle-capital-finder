import "server-only"
import { createHash } from "node:crypto"
import { chainBySlug, parseTokenKey } from "@/lib/chains"
import { cached } from "@/lib/cache"
import { addressHash } from "@/lib/privacy"
import { getZerionChart, type ChartPeriod } from "@/lib/sources/zerion"
import { getPriceChart } from "@/lib/sources/defillama"
import { addSeries, restSeries, sumSeries, type Point } from "@/lib/domain/history"

/** Più è corto il periodo, più spesso cambia l'ultimo punto. */
const TTL_BY_PERIOD: Record<ChartPeriod, number> = { day: 5 * 60, week: 15 * 60, month: 60 * 60, year: 60 * 60, max: 60 * 60 }

/** Durata di default se non c'è la griglia Zerion. */
const DEFAULT_SECONDS: Record<ChartPeriod, number> = { day: 86_400, week: 7 * 86_400, month: 30 * 86_400, year: 365 * 86_400, max: 3 * 365 * 86_400 }
/** ~100 prezzi per token: DefiLlama ne accetta 500 per richiesta, così stanno 5 token per chiamata. */
const TARGET_POINTS = 100

/** Passo DefiLlama ("1h", "6h", "3d"…) per coprire `seconds` con circa TARGET_POINTS punti. */
function llamaStep(seconds: number): { period: string; step: number } {
  const hours = Math.max(1, Math.ceil(seconds / TARGET_POINTS / 3_600))
  if (hours < 24) return { period: `${hours}h`, step: hours * 3_600 }
  const days = Math.ceil(hours / 24)
  return { period: `${days}d`, step: days * 86_400 }
}

export type HistoryInput = { address: string; fungibleIds: string[]; rest: [string, number][]; covered: [string, number][] }

const shortHash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 12)

async function zerionPart(wallets: HistoryInput[], period: ChartPeriod) {
  const usable = wallets.filter((w) => w.fungibleIds.length > 0)
  const results = await Promise.all(
    usable.map(async (w) => {
      const ids = [...w.fungibleIds].sort()
      try {
        return await cached(`history:v1:${addressHash(w.address)}:${period}:${shortHash(ids.join(","))}`, TTL_BY_PERIOD[period], () =>
          getZerionChart(w.address, period, ids)
        )
      } catch (e) {
        console.warn(`[history] storico Zerion non disponibile (${period}): ${(e as Error).message}`)
        return null
      }
    })
  )
  return {
    series: results.filter((r): r is Point[] => r !== null),
    failed: usable.filter((_, i) => results[i] === null),
  }
}

/**
 * Storico del valore totale: storico vero Zerion dei token in wallet + il resto (DeFi, HyperEVM,
 * token minori) ricostruito con quantità attuali e prezzi storici DefiLlama.
 */
export async function loadHistory(wallets: HistoryInput[], period: ChartPeriod): Promise<{ points: Point[]; missing: number; estimated: boolean }> {
  const zerion = await zerionPart(wallets, period)
  const real = sumSeries(zerion.series)

  // quantità per token, sommate sui wallet → coin id DefiLlama
  const qty = new Map<string, number>()
  // wallet senza storico Zerion (es. contratti): anche i token coperti si ricostruiscono coi prezzi
  const failed = new Set(zerion.failed.map((w) => w.address))
  for (const w of wallets)
    for (const [key, q] of [...w.rest, ...(failed.has(w.address) ? w.covered : [])]) {
      const t = parseTokenKey(key)
      if (!t) continue
      const coin = `${chainBySlug(t.chain.slug).llamaPrices}:${t.address}`
      qty.set(coin, (qty.get(coin) ?? 0) + q)
    }
  const rest = [...qty].filter(([, q]) => q !== 0)

  const now = Math.floor(Date.now() / 1000)
  const start = real.length ? real[0][0] : now - DEFAULT_SECONDS[period]
  const cfg = llamaStep(now - start)
  const span = Math.min(TARGET_POINTS + 2, Math.ceil((now - start) / cfg.step) + 1)
  let prices = new Map<string, Point[]>()
  if (rest.length) {
    const coins = rest.map(([c]) => c).sort()
    try {
      prices = new Map(
        await cached(`llama-chart:v1:${period}:${start - (start % cfg.step)}:${shortHash(coins.join(","))}`, TTL_BY_PERIOD[period], async () => [
          ...(await getPriceChart(coins, start, cfg.period, span)),
        ])
      )
    } catch (e) {
      console.warn(`[history] prezzi storici non disponibili (${period}): ${(e as Error).message}`)
    }
  }

  // griglia: quella Zerion se c'è, altrimenti i timestamp dei prezzi
  const grid = real.length
    ? real.map(([t]) => t)
    : [...new Set([...prices.values()].flatMap((s) => s.map(([t]) => t)))].sort((a, b) => a - b)
  const estimated = restSeries(grid, rest, prices)
  return {
    points: addSeries(real.length ? real : grid.map((t) => [t, 0] as Point), estimated),
    missing: zerion.failed.length,
    estimated: rest.length > 0 && prices.size > 0,
  }
}
