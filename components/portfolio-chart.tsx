"use client"

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Skeleton } from "@/components/ui/skeleton"
import { anchorTo, changeOf, type Point } from "@/lib/domain/history"
import { pct, usdShort, usdWhole } from "@/lib/format"
import { store } from "@/lib/store"
import { track } from "@/lib/analytics"
import type { HistoryPeriod, HistoryResponse } from "@/lib/types"
import { cn } from "@/lib/utils"

const PERIODS: { value: HistoryPeriod; label: string; since: string }[] = [
  { value: "day", label: "24h", since: "nelle ultime 24 ore" },
  { value: "week", label: "7g", since: "negli ultimi 7 giorni" },
  { value: "month", label: "30g", since: "negli ultimi 30 giorni" },
  { value: "year", label: "1a", since: "nell'ultimo anno" },
  { value: "max", label: "Max", since: "da sempre" },
]

export type HistoryWallet = { address: string; fungibleIds: string[]; rest: [string, number][]; covered: [string, number][] }

type State = { status: "idle" | "loading" | "error"; data?: HistoryResponse }

/** Storico per periodo, con una cache per la sessione: cambiare periodo e tornare indietro non rifà la chiamata. */
function useHistory(wallets: HistoryWallet[], demo: boolean, ready: boolean, period: HistoryPeriod): State {
  const key = demo ? "demo" : wallets.map((w) => `${w.address}:${w.fungibleIds.length}:${w.rest.length}`).join("|")
  const cache = useRef(new Map<string, HistoryResponse>())
  const [state, setState] = useState<State>({ status: "loading" })

  useEffect(() => {
    if (!ready) return
    const hit = cache.current.get(`${key}|${period}`)
    if (hit) {
      setState({ status: "idle", data: hit })
      return
    }
    if (!demo && wallets.length === 0) {
      setState({ status: "error" })
      return
    }
    const ctrl = new AbortController()
    setState((s) => ({ status: "loading", data: s.data }))
    fetch("/api/history", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(demo ? { period, demo: true } : { period, wallets }),
      signal: ctrl.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status))
        const data = (await r.json()) as HistoryResponse
        if (data.points.length < 2) throw new Error("vuoto")
        cache.current.set(`${key}|${period}`, data)
        setState({ status: "idle", data })
      })
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setState({ status: "error" })
      })
    return () => ctrl.abort()
    // `wallets` è derivato da `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, period, ready, demo])

  return state
}

const W = 1000
const H = 240

function geometry(points: Point[]) {
  const vals = points.map((p) => p[1])
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const pad = (max - min) * 0.12 || max * 0.05 || 1
  const lo = min - pad
  const hi = max + pad
  const t0 = points[0][0]
  const t1 = points[points.length - 1][0]
  const x = (t: number) => (t1 === t0 ? W : ((t - t0) / (t1 - t0)) * W)
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H
  const xy = points.map(([t, v]) => [x(t), y(v)] as const)
  const line = xy.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)},${b.toFixed(1)}`).join("")
  return { xy, line, area: `${line}L${W},${H}L0,${H}Z`, base: y(points[0][1]) }
}

function when(t: number, period: HistoryPeriod) {
  const d = new Date(t * 1000)
  if (period === "day") return d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })
  if (period === "week") return d.toLocaleString("it-IT", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
  return d.toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" })
}

/** Totale in evidenza + andamento nel tempo, alla Rabby: linea verde se sale, rossa se scende. */
export function PortfolioChart({
  total,
  ready,
  demo,
  wallets,
  walletCount,
  meta,
}: {
  /** totale calcolato dall'app (token + DeFi); null finché non arriva il primo wallet */
  total: number | null
  /** tutti i wallet caricati: si può chiedere lo storico */
  ready: boolean
  demo: boolean
  wallets: HistoryWallet[]
  /** wallet letti in tutto: se lo storico ne copre meno, la variazione lo dice */
  walletCount: number
  meta: ReactNode
}) {
  const [period, setPeriod] = useState<HistoryPeriod>(() => {
    const p = typeof window === "undefined" ? null : store.get<string>("icf:period", "month")
    return (PERIODS.some((x) => x.value === p) ? p : "month") as HistoryPeriod
  })
  const { status, data } = useHistory(wallets, demo, ready, period)
  // l'ultimo punto è sempre il totale mostrato sopra
  const points = useMemo(
    () => (data?.period === period && total != null ? anchorTo(data.points, total) : null),
    [data, period, total]
  )
  const [hover, setHover] = useState<number | null>(null)
  const gid = useId()

  const geo = useMemo(() => (points && points.length > 1 ? geometry(points) : null), [points])
  const ch = points ? changeOf(points) : null
  const up = (ch?.abs ?? 0) >= 0
  const tone = up ? "text-risk-low" : "text-risk-high"
  const since = PERIODS.find((p) => p.value === period)!.since
  // i wallet senza storico Zerion vengono ricostruiti coi prezzi: restano fuori solo quelli senza dati (fallback Alchemy)
  const covered = demo ? walletCount : wallets.length

  const pick = (clientX: number, el: HTMLElement) => {
    if (!points) return
    const r = el.getBoundingClientRect()
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width))
    const t = points[0][0] + f * (points[points.length - 1][0] - points[0][0])
    let best = 0
    for (let i = 1; i < points.length; i++) if (Math.abs(points[i][0] - t) < Math.abs(points[best][0] - t)) best = i
    setHover(best)
  }
  const onKey = (e: KeyboardEvent) => {
    if (!points) return
    const step = e.shiftKey ? 10 : 1
    if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? points.length - 1) - step))
    else if (e.key === "ArrowRight") setHover((h) => Math.min(points.length - 1, (h ?? points.length - 1) + step))
    else if (e.key === "Escape") setHover(null)
    else return
    e.preventDefault()
  }

  const hp = hover != null && points ? points[hover] : null
  const hch = hover != null && points ? changeOf(points, hover) : null
  const hxy = hover != null && geo ? geo.xy[hover] : null

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-sm text-muted-foreground">Valore totale</p>
          {total == null ? (
            <Skeleton className="h-10 w-56" />
          ) : (
            <p className="tabular text-4xl font-semibold tracking-tight sm:text-5xl">
              {usdWhole(total)} <span className="text-xl font-medium text-muted-foreground sm:text-2xl">USD</span>
            </p>
          )}
          <p className={cn("tabular min-h-5 text-sm", ch ? tone : "text-muted-foreground")} aria-live="polite">
            {ch && ch.pct != null ? (
              <>
                <span className="font-medium">
                  {up ? "+" : "−"}
                  {pct(Math.abs(ch.pct))} ({up ? "+" : "−"}
                  {usdShort(Math.abs(ch.abs))} USD)
                </span>{" "}
                <span className="text-muted-foreground">
                  {since}
                  {covered < walletCount && ` · solo ${covered} di ${walletCount} wallet`}
                </span>
              </>
            ) : status === "error" ? (
              "Andamento non disponibile"
            ) : (
              " "
            )}
          </p>
        </div>
        <ToggleGroup
          type="single"
          value={period}
          onValueChange={(v) => {
            if (!v) return
            setPeriod(v as HistoryPeriod)
            setHover(null)
            store.set("icf:period", v)
            track("history_period_changed", { period: v, demo })
          }}
          aria-label="Periodo del grafico"
        >
          {PERIODS.map((p) => (
            <ToggleGroupItem key={p.value} value={p.value} className="px-3">
              {p.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="relative h-44 sm:h-56">
        {geo && points ? (
          <div
            className={cn(
              "relative h-full touch-pan-y rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
              status === "loading" && "opacity-50 transition-opacity"
            )}
            tabIndex={0}
            role="img"
            aria-label={`Andamento ${since}: da ${usdWhole(points[0][1])} a ${usdWhole(points[points.length - 1][1])} USD. Frecce per esplorare.`}
            onPointerMove={(e: PointerEvent<HTMLDivElement>) => pick(e.clientX, e.currentTarget)}
            onPointerDown={(e: PointerEvent<HTMLDivElement>) => pick(e.clientX, e.currentTarget)}
            onPointerLeave={() => setHover(null)}
            onKeyDown={onKey}
            onBlur={() => setHover(null)}
          >
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={cn("size-full overflow-visible", tone)} aria-hidden>
              <defs>
                <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1="0" x2={W} y1={geo.base} y2={geo.base} className="stroke-muted-foreground/40" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
              <path d={geo.area} fill={`url(#${gid})`} />
              <path d={geo.line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              {hxy && <line x1={hxy[0]} x2={hxy[0]} y1="0" y2={H} className="stroke-foreground/30" vectorEffect="non-scaling-stroke" />}
            </svg>
            {hxy && hp && hch && (
              <>
                <span
                  className={cn("pointer-events-none absolute size-2.5 -translate-1/2 rounded-full bg-current ring-4 ring-background", tone)}
                  style={{ left: `${(hxy[0] / W) * 100}%`, top: `${(hxy[1] / H) * 100}%` }}
                  aria-hidden
                />
                <div
                  className="tabular pointer-events-none absolute top-0 z-10 rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-md"
                  style={{
                    left: `${(hxy[0] / W) * 100}%`,
                    transform: `translateX(${hxy[0] / W > 0.7 ? "calc(-100% - 10px)" : "10px"})`,
                  }}
                >
                  <p className="text-muted-foreground">{when(hp[0], period)}</p>
                  <p className="text-sm font-medium">{usdWhole(hp[1])} USD</p>
                  {hch.pct != null && (
                    <p className={hch.abs >= 0 ? "text-risk-low" : "text-risk-high"}>
                      {hch.abs >= 0 ? "+" : "−"}
                      {pct(Math.abs(hch.pct))} dall&apos;inizio
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        ) : status === "error" ? (
          <div className="flex h-full items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
            Storico non disponibile per questi wallet.
          </div>
        ) : (
          <Skeleton className="h-full w-full" aria-busy="true" />
        )}
      </div>

      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="tabular">{meta}</span>
        <span>
          {data?.estimated
            ? "Storico Zerion per i token in wallet; DeFi e HyperEVM stimati con le quantità attuali ai prezzi DefiLlama"
            : "Storico dei token in wallet (fonte Zerion)"}
          {covered < walletCount && ` · ${walletCount - covered} wallet senza storico`}
        </span>
      </div>
    </div>
  )
}
