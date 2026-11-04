"use client"

import { useState } from "react"
import { AlertTriangle, ChevronDown, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { ApyBar } from "@/components/charts"
import { chainBySlug } from "@/lib/chains"
import { gasWarning, isIdle } from "@/lib/domain/classify"
import { opportunitiesFor, yieldRange } from "@/lib/domain/opportunities"
import type { Balance, Opportunity, Risk, RiskMax } from "@/lib/types"
import { pct, rangeShort, usdShort } from "@/lib/format"
import { track } from "@/lib/analytics"
import { cn } from "@/lib/utils"

export function RiskMarker({ risk }: { risk: Risk }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      {risk === "Basso" && <span className="size-2.5 rounded-full bg-risk-low" aria-hidden />}
      {risk === "Medio" && <span className="size-0 border-x-[6px] border-b-[10px] border-x-transparent border-b-risk-mid" aria-hidden />}
      {risk === "Alto" && <span className="size-2.5 bg-risk-high" aria-hidden />}
      Rischio {risk.toLowerCase()}
    </span>
  )
}

function OpportunityList({ ops, demo }: { ops: Opportunity[]; demo: boolean }) {
  const scale = Math.max(1, ...ops.map((o) => o.apyBase + o.apyReward))
  return (
    <ul className="flex flex-col divide-y">
      {ops.map((o) => (
        <li key={o.id} className="grid gap-x-6 gap-y-2 py-3 sm:grid-cols-[minmax(10rem,1.2fr)_minmax(8rem,1fr)_auto] sm:items-center">
          <div className="flex flex-col gap-1">
            <span className="font-medium">
              {o.protocol} <span className="font-normal text-muted-foreground">· {o.kind}</span>
            </span>
            <RiskMarker risk={o.risk} />
            {o.signals.length > 0 && <span className="text-xs text-muted-foreground">{o.signals.join(" · ")}</span>}
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="tabular text-sm">
              ~{pct(o.apyTotal)}{" "}
              <span className="text-muted-foreground">
                {o.apyMean30d != null ? "media 30 g · oggi " : ""}base {pct(o.apyBase)} · reward {pct(o.apyReward)}
              </span>
            </span>
            <ApyBar base={o.apyBase} reward={o.apyReward} scale={scale} />
          </div>
          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <span className="tabular text-xs text-muted-foreground">TVL {usdShort(o.tvlUsd)} USD</span>
            <Button variant="outline" size="sm" asChild>
              <a
                href={o.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track("opportunity_clicked", { project: o.project, risk: o.risk, chain: o.chain, demo })}
              >
                Apri <ExternalLink />
                <span className="sr-only">(si apre in una nuova scheda)</span>
              </a>
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}

function IdleRow({
  token,
  kept,
  onToggleKeep,
  riskMax,
  candidates,
  walletLabel,
  demo,
}: {
  token: Balance
  kept: boolean
  onToggleKeep: () => void
  riskMax: RiskMax
  candidates: Opportunity[] | undefined
  walletLabel: string
  demo: boolean
}) {
  const [open, setOpen] = useState(false)
  const ops = opportunitiesFor(candidates, riskMax)
  const range = yieldRange(token.valueUsd, ops)
  const gas = gasWarning(token.valueUsd)
  const chain = chainBySlug(token.chain).name
  return (
    <Collapsible open={open && !kept} onOpenChange={setOpen} className={cn("rounded-lg border", kept && "opacity-60")}>
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 p-3 lg:grid-cols-[minmax(9rem,1.3fr)_6.5rem_minmax(9rem,1fr)_17rem]">
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{token.symbol}</span>
          <span className="truncate text-xs text-muted-foreground">
            {chain} · {walletLabel}
          </span>
        </div>
        <span className="tabular text-right font-medium lg:text-left">{usdShort(token.valueUsd)} USD</span>
        <div className="col-span-2 flex flex-col text-sm lg:col-span-1">
          {kept ? (
            <span className="text-muted-foreground">Escluso dal conto</span>
          ) : range ? (
            <span className="tabular">{rangeShort(range[0], range[1])} USD/anno</span>
          ) : (
            <span className="text-muted-foreground">n/d a rischio {riskMax.toLowerCase()}</span>
          )}
          {gas && !kept && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <AlertTriangle className="size-3" aria-hidden /> Il gas potrebbe costare più del rendimento
            </span>
          )}
        </div>
        <div className="col-span-2 flex items-center justify-between gap-4 lg:col-span-1 lg:justify-end">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm whitespace-nowrap text-muted-foreground">
            <Switch checked={kept} onCheckedChange={onToggleKeep} aria-label={`Lo tengo apposta: ${token.symbol} su ${chain}`} />
            Lo tengo
          </label>
          <CollapsibleTrigger asChild>
            <Button variant="secondary" size="sm" disabled={kept || ops.length === 0} aria-label={ops.length ? `Vedi ${ops.length} opportunità per ${token.symbol} su ${chain}` : undefined}>
              {ops.length === 0 ? "Nessuna pool" : `Vedi ${ops.length}`}
              <ChevronDown className={cn("transition-transform", open && "rotate-180")} aria-hidden />
            </Button>
          </CollapsibleTrigger>
        </div>
      </div>
      <CollapsibleContent className="border-t px-3">
        <OpportunityList ops={ops} demo={demo} />
      </CollapsibleContent>
    </Collapsible>
  )
}

export function IdleInbox({
  balances,
  kept,
  onToggleKeep,
  riskMax,
  opps,
  walletLabel,
  demo,
}: {
  balances: Balance[]
  kept: Set<string>
  onToggleKeep: (id: string) => void
  riskMax: RiskMax
  opps: Record<string, Opportunity[]>
  walletLabel: (address: string) => string
  demo: boolean
}) {
  const idle = balances.filter(isIdle).sort((a, b) => b.valueUsd - a.valueUsd)
  const active = idle.filter((t) => !kept.has(t.id))
  const held = idle.filter((t) => kept.has(t.id))

  if (idle.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-muted-foreground">
        Nessun asset fermo: tutto il capitale classificato sta già lavorando.
      </p>
    )
  }

  const row = (t: Balance, isKept: boolean) => (
    <IdleRow
      key={t.id}
      token={t}
      kept={isKept}
      onToggleKeep={() => onToggleKeep(t.id)}
      riskMax={riskMax}
      candidates={opps[t.tokenKey]}
      walletLabel={walletLabel(t.wallet)}
      demo={demo}
    />
  )

  return (
    <div className="flex flex-col gap-2">
      {active.map((t) => row(t, false))}
      {held.length > 0 && (
        <div className="mt-2 flex flex-col gap-2">
          <p className="text-xs text-muted-foreground">Tenuti apposta ({held.length}), esclusi dal capitale fermo</p>
          {held.map((t) => row(t, true))}
        </div>
      )}
    </div>
  )
}
