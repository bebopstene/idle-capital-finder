import { isHexAddress } from "@/lib/addresses"
import { parseTokenKey } from "@/lib/chains"
import { MAX_REST } from "@/lib/portfolio"
import { loadHistory, type HistoryInput } from "@/lib/history"
import { CHART_PERIODS, MAX_CHART_FUNGIBLES, type ChartPeriod } from "@/lib/sources/zerion"
import type { HistoryResponse } from "@/lib/types"

export const maxDuration = 60

const FUNGIBLE_ID = /^[\w.-]{1,100}$/
const isPair = (r: unknown) => Array.isArray(r) && r.length === 2 && typeof r[0] === "string" && !!parseTokenKey(r[0]) && Number.isFinite(r[1])

/**
 * POST { period, wallets: [{ address, fungibleIds, rest }] } (max 5 wallet) → storico del valore totale.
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
    return Response.json({ period, points: snap[period] ?? [], missing: 0, estimated: true, demo: true } satisfies HistoryResponse)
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
        w.fungibleIds.every((id: unknown) => typeof id === "string" && FUNGIBLE_ID.test(id)) &&
        [w.rest ?? [], w.covered ?? []].every((list) => Array.isArray(list) && list.length <= MAX_REST * 2 && list.every(isPair))
    )
  if (!valid) return Response.json({ message: "Serve { period, wallets: [{ address, fungibleIds, rest, covered }] }" }, { status: 400 })

  const wallets = (raw as HistoryInput[]).map((w) => ({ address: w.address.toLowerCase(), fungibleIds: w.fungibleIds, rest: w.rest ?? [], covered: w.covered ?? [] }))
  const { points, missing, estimated } = await loadHistory(wallets, period)
  if (points.length < 2) return Response.json({ message: "Storico non disponibile" }, { status: 502 })
  return Response.json({ period, points, missing, estimated } satisfies HistoryResponse, { headers: { "cache-control": "no-store" } })
}
