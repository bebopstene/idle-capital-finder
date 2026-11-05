import "server-only"
import { createHash } from "node:crypto"
import { cached } from "@/lib/cache"
import { addressHash } from "@/lib/privacy"
import { getZerionChart, type ChartPeriod } from "@/lib/sources/zerion"
import { sumSeries, type Point } from "@/lib/domain/history"

/** Più è corto il periodo, più spesso cambia l'ultimo punto. */
const TTL_BY_PERIOD: Record<ChartPeriod, number> = { day: 5 * 60, week: 15 * 60, month: 60 * 60, year: 60 * 60, max: 60 * 60 }

export type HistoryInput = { address: string; fungibleIds: string[] }

export async function loadHistory(wallets: HistoryInput[], period: ChartPeriod): Promise<{ points: Point[]; missing: number }> {
  const usable = wallets.filter((w) => w.fungibleIds.length > 0)
  const results = await Promise.all(
    usable.map(async (w) => {
      const ids = [...w.fungibleIds].sort()
      const idsHash = createHash("sha256").update(ids.join(",")).digest("hex").slice(0, 12)
      try {
        return await cached(`history:v1:${addressHash(w.address)}:${period}:${idsHash}`, TTL_BY_PERIOD[period], () =>
          getZerionChart(w.address, period, ids)
        )
      } catch (e) {
        console.warn(`[history] storico non disponibile (${period}): ${(e as Error).message}`)
        return null
      }
    })
  )
  const ok = results.filter((r): r is Point[] => r !== null)
  return { points: sumSeries(ok), missing: wallets.length - ok.length }
}
