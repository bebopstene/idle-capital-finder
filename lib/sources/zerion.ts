import "server-only"
import { CHAINS, CHART_CHAINS, chainByZerion, type ChainSlug } from "@/lib/chains"
import { fetchWithRetry } from "@/lib/http"

const BASE = "https://api.zerion.io/v1"
/** Un wallet grande con le 8 chain impiega 5-10 s: 8 s per tentativo sono troppo pochi (vedi docs/engineering.md §7). */
const ZERION_TIMEOUT = 20_000

export type ZerionPosition = {
  id: string
  /** id Zerion del token (uguale su tutte le chain): serve a filtrare lo storico */
  fungibleId: string | null
  chain: ChainSlug
  positionType: "wallet" | "deposit" | "loan" | "locked" | "staked" | "reward" | "investment" | string
  protocol: string | null
  protocolModule: string | null
  name: string
  groupId: string | null
  symbol: string
  tokenName: string
  /** indirizzo del token sulla chain della posizione; null = nativo */
  address: string | null
  quantity: number
  valueUsd: number | null
  verified: boolean
}

type Raw = {
  id: string
  attributes: {
    protocol: string | null
    protocol_module?: string | null
    name: string
    group_id?: string | null
    position_type: string
    quantity: { float: number }
    value: number | null
    fungible_info: { name: string; symbol: string; flags?: { verified?: boolean }; implementations: { chain_id: string; address: string | null }[] }
    flags?: { is_trash?: boolean }
  }
  relationships: { chain: { data: { id: string } }; fungible?: { data?: { id: string } } }
}

const auth = () => {
  const key = process.env.ZERION_API_KEY
  if (!key) throw new Error("ZERION_API_KEY mancante")
  return `Basic ${Buffer.from(`${key}:`).toString("base64")}`
}

export const CHART_PERIODS = ["day", "week", "month", "year", "max"] as const
export type ChartPeriod = (typeof CHART_PERIODS)[number]
/** Zerion accetta al massimo 25 filter[fungible_ids] per richiesta. */
export const MAX_CHART_FUNGIBLES = 25

/**
 * Storico del valore in wallet: [unix seconds, USD][].
 * Filtriamo sui token verificati che l'app conta: senza filtro Zerion include lo spam
 * (su vitalik.eth 1,19 M contro 156k). Lo storico Zerion copre solo i token in wallet: niente DeFi, niente HyperEVM.
 */
export async function getZerionChart(address: string, period: ChartPeriod, fungibleIds: string[]): Promise<[number, number][]> {
  const params = new URLSearchParams({
    currency: "usd",
    "filter[chain_ids]": CHART_CHAINS.map((c) => c.zerion).join(","),
    "filter[fungible_ids]": fungibleIds.slice(0, MAX_CHART_FUNGIBLES).join(","),
  })
  const res = await fetchWithRetry("Zerion", `${BASE}/wallets/${address}/charts/${period}?${params}`, {
    headers: { accept: "application/json", authorization: auth() },
    timeoutMs: ZERION_TIMEOUT,
  })
  const json = (await res.json()) as { data: { attributes: { points: [number, number][] } } }
  return json.data.attributes.points
}

export async function getZerionPositions(address: string): Promise<ZerionPosition[]> {
  const params = new URLSearchParams({
    "filter[positions]": "no_filter",
    "filter[trash]": "only_non_trash",
    "filter[chain_ids]": CHAINS.map((c) => c.zerion).join(","),
    currency: "usd",
    sort: "value",
  })
  const res = await fetchWithRetry("Zerion", `${BASE}/wallets/${address}/positions/?${params}`, {
    headers: { accept: "application/json", authorization: auth() },
    timeoutMs: ZERION_TIMEOUT,
  })
  const json = (await res.json()) as { data: Raw[] }
  const out: ZerionPosition[] = []
  for (const r of json.data) {
    const c = chainByZerion(r.relationships.chain.data.id)
    if (!c || r.attributes.flags?.is_trash) continue
    const a = r.attributes
    const impl = a.fungible_info.implementations.find((i) => i.chain_id === c.zerion)
    out.push({
      id: r.id,
      fungibleId: r.relationships.fungible?.data?.id ?? null,
      chain: c.slug,
      positionType: a.position_type,
      protocol: a.protocol,
      protocolModule: a.protocol_module ?? null,
      name: a.name,
      groupId: a.group_id ?? null,
      symbol: a.fungible_info.symbol,
      tokenName: a.fungible_info.name,
      address: impl?.address ?? null,
      quantity: a.quantity.float,
      valueUsd: a.value,
      verified: !!a.fungible_info.flags?.verified,
    })
  }
  return out
}
