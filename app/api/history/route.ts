import { isHexAddress } from "@/lib/addresses"
import { loadHistory, type HistoryInput } from "@/lib/history"
import { CHART_PERIODS, MAX_CHART_FUNGIBLES, type ChartPeriod } from "@/lib/sources/zerion"
import type { HistoryResponse } from "@/lib/types"

export const maxDuration = 60

const FUNGIBLE_ID = /^[\w.-]{1,100}$/

/**
 * POST { period, wallets: [{ address, fungibleIds }] } (max 5 wallet) → storico del valore in wallet.
 * POST { period, demo: true } → snapshot dell'esempio.
 * Gli indirizzi viaggiano nel body, mai nell'URL.
 */
export async function POST(req: Request) {
  let body: { period?: unknown; wallets?: unknown; demo?: unknown }
  try {
    body = await req.json()
  } catch {
    return Response.json({ message: "Body JSON non valido" }, { status: 400 })
  }
  const period = body.period as ChartPeriod
  if (!CHART_PERIODS.includes(period)) return Response.json({ field: "period", message: "Periodo non valido" }, { status: 400 })

  if (body.demo === true) {
    const snap = (await import("@/data/demo-history.json")).default as unknown as Record<ChartPeriod, [number, number][]>
    return Response.json({ period, points: snap[period] ?? [], missing: 0, demo: true } satisfies HistoryResponse)
  }

  const raw = body.wallets
  const valid =
    Array.isArray(raw) &&
    raw.length > 0 &&
    raw.length <= 5 &&
    raw.every(
      (w) =>
        typeof w?.address === "string" &&
        isHexAddress(w.address) &&
        Array.isArray(w.fungibleIds) &&
        w.fungibleIds.length <= MAX_CHART_FUNGIBLES &&
        w.fungibleIds.every((id: unknown) => typeof id === "string" && FUNGIBLE_ID.test(id))
    )
  if (!valid) return Response.json({ message: "Serve { period, wallets: [{ address, fungibleIds }] }" }, { status: 400 })

  const wallets = (raw as HistoryInput[]).map((w) => ({ address: w.address.toLowerCase(), fungibleIds: w.fungibleIds }))
  const { points, missing } = await loadHistory(wallets, period)
  if (points.length === 0) return Response.json({ message: "Storico non disponibile" }, { status: 502 })
  return Response.json({ period, points, missing } satisfies HistoryResponse, { headers: { "cache-control": "no-store" } })
}
