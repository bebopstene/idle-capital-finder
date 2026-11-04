"use client"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { chainBySlug } from "@/lib/chains"
import { isIdle } from "@/lib/domain/classify"
import type { ChainRow } from "@/lib/domain/summary"
import type { Balance, Wallet } from "@/lib/types"
import { pct, usdExact, usdShort } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Barra 100%: al lavoro / fermo / altro. */
export function SplitBar({ total, working, idle, other }: { total: number; working: number; idle: number; other: number }) {
  const parts = [
    { key: "working", label: "Al lavoro", value: working, cls: "bg-working" },
    { key: "idle", label: "Fermo", value: idle, cls: "bg-idle" },
    { key: "other", label: "Altro (altcoin, tenuti apposta)", value: other, cls: "bg-muted-foreground/25" },
  ].filter((p) => p.value > 0)
  if (total <= 0) return <div className="h-3 w-full rounded-full bg-muted" />
  return (
    <div className="flex flex-col gap-2">
      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={parts.map((p) => `${p.label} ${pct((p.value / total) * 100)}`).join(", ")}
      >
        {parts.map((p) => (
          <Tooltip key={p.key}>
            <TooltipTrigger asChild>
              <div className={cn("h-full transition-all duration-500", p.cls)} style={{ width: `${(p.value / total) * 100}%` }} />
            </TooltipTrigger>
            <TooltipContent>
              {p.label}: {usdExact(p.value)}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <ul className="tabular flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2">
            <span className={cn("size-2.5 rounded-sm", p.cls)} aria-hidden />
            <span className="text-muted-foreground">{p.label}</span>
            <span className="font-medium">{pct((p.value / total) * 100)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const SHADES = ["bg-foreground/85", "bg-foreground/60", "bg-foreground/40", "bg-foreground/25", "bg-foreground/15"]
export const walletShade = (i: number) => SHADES[i % SHADES.length]

export function ChainBars({ rows, wallets }: { rows: ChainRow[]; wallets: Wallet[] }) {
  const max = Math.max(1, ...rows.map((r) => r.total))
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Nessun valore da mostrare.</p>
  return (
    <div className="flex flex-col gap-3">
      {wallets.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {wallets.map((w, i) => (
            <li key={w.address} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-sm", walletShade(i))} aria-hidden />
              {w.label}
            </li>
          ))}
        </ul>
      )}
      <ul className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <li key={r.chain} className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3 text-sm">
            <span className="truncate">{r.name}</span>
            <div className="flex h-2.5 overflow-hidden rounded-sm" style={{ width: `${Math.max(1, (r.total / max) * 100)}%` }}>
              {wallets.map((w, i) =>
                (r.parts[w.address] ?? 0) > 0 ? (
                  <Tooltip key={w.address}>
                    <TooltipTrigger asChild>
                      <div className={cn("h-full", walletShade(i))} style={{ width: `${(r.parts[w.address] / r.total) * 100}%` }} />
                    </TooltipTrigger>
                    <TooltipContent>
                      {w.label}: {usdExact(r.parts[w.address])}
                    </TooltipContent>
                  </Tooltip>
                ) : null
              )}
            </div>
            <span className="tabular text-right">{usdShort(r.total)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Top 10 token per valore (stesso token su wallet diversi sommato), i fermi nel colore d'accento. */
export function TokenBars({ balances, kept }: { balances: Balance[]; kept: Set<string> }) {
  const agg = new Map<string, { key: string; symbol: string; chain: Balance["chain"]; value: number; idle: number }>()
  for (const t of balances) {
    const a = agg.get(t.tokenKey) ?? { key: t.tokenKey, symbol: t.symbol, chain: t.chain, value: 0, idle: 0 }
    a.value += t.valueUsd
    if (isIdle(t) && !kept.has(t.id)) a.idle += t.valueUsd
    agg.set(t.tokenKey, a)
  }
  const top = [...agg.values()].sort((a, b) => b.value - a.value).slice(0, 10)
  const max = Math.max(1, ...top.map((t) => t.value))
  if (top.length === 0) return <p className="text-sm text-muted-foreground">Nessun token sopra 1 USD.</p>
  return (
    <ul className="flex flex-col gap-2">
      {top.map((t) => (
        <li key={t.key} className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3 text-sm">
          <span className="truncate">
            {t.symbol} <span className="text-xs text-muted-foreground">{chainBySlug(t.chain).short}</span>
          </span>
          <div className="flex h-2.5 overflow-hidden rounded-sm" style={{ width: `${Math.max(1, (t.value / max) * 100)}%` }}>
            <div className="h-full bg-idle" style={{ width: `${(t.idle / t.value) * 100}%` }} />
            <div className="h-full flex-1 bg-foreground/40" />
          </div>
          <span className="tabular text-right">{usdShort(t.value)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Barra APY: base piena + reward tratteggiata, scala comune al gruppo. */
export function ApyBar({ base, reward, scale }: { base: number; reward: number; scale: number }) {
  const w = (v: number) => `${Math.min(100, (v / scale) * 100)}%`
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-sm bg-muted" role="img" aria-label={`APY base ${pct(base)}, reward ${pct(reward)}`}>
      <div className="h-full bg-foreground/70" style={{ width: w(base) }} />
      <div
        className="h-full"
        style={{
          width: w(reward),
          backgroundImage: "repeating-linear-gradient(135deg, var(--muted-foreground) 0 2px, transparent 2px 5px)",
        }}
      />
    </div>
  )
}
