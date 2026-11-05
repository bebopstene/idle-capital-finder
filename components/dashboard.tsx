"use client"

import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, ArrowLeft, Check, Loader2, RotateCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Skeleton } from "@/components/ui/skeleton"
import { CHAINS, type ChainSlug } from "@/lib/chains"
import { byChain, summarize } from "@/lib/domain/summary"
import { isDemo } from "@/lib/addresses"
import { rangeShort, usdShort } from "@/lib/format"
import { store } from "@/lib/store"
import { track } from "@/lib/analytics"
import type { RiskMax, WalletBlock } from "@/lib/types"
import { usePortfolio } from "@/components/use-portfolio"
import { IdleInbox } from "@/components/idle-inbox"
import { PortfolioChart } from "@/components/portfolio-chart"
import { ChainBars, SplitBar, TokenBars } from "@/components/charts"
import { CoverageTable, PositionsTable, TokensTable, type ChainView } from "@/components/tables"

const time = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : "")
const date = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" }) : "")

/** Il wallet che corrisponde a un input (indirizzo o ENS). */
const matches = (b: WalletBlock, item: string) => b.wallet.address === item || b.wallet.ens === item

export function Dashboard({
  items,
  runId,
  onBack,
  onRetry,
  onDemo,
  onFieldError,
}: {
  items: string[]
  runId: number
  onBack: () => void
  onRetry: () => void
  onDemo: () => void
  onFieldError: (e: { field?: string; message: string }) => void
}) {
  const { state, retryWallet } = usePortfolio(items, runId)
  const demo = isDemo(items)
  const [riskMax, setRiskMax] = useState<RiskMax>("Basso")
  const [kept, setKept] = useState<Set<string>>(() => new Set(typeof window === "undefined" ? [] : store.get<string[]>("icf:kept", [])))

  useEffect(() => {
    if (state.phase === "fatal" && state.fatal?.field) onFieldError(state.fatal)
  }, [state.phase, state.fatal, onFieldError])

  // Wallet nell'ordine dell'input
  const blocks = useMemo(
    () => items.map((it) => state.wallets.find((b) => matches(b, it))).filter((b): b is WalletBlock => !!b),
    [items, state.wallets]
  )
  const wallets = blocks.map((b) => b.wallet)
  const balances = blocks.flatMap((b) => b.balances)
  const positions = blocks.flatMap((b) => b.positions)
  const complete = state.phase === "done"
  const oppsReady = state.phase === "opportunities" || complete
  const s = summarize(balances, positions, kept, riskMax, state.opps)
  const chains = byChain(balances, positions, wallets.map((w) => w.address))
  const labelOf = (a: string) => wallets.find((w) => w.address === a)?.label ?? a.slice(0, 8)

  useEffect(() => {
    if (!complete) return
    track("analysis_completed", {
      demo,
      wallets: blocks.length,
      wallet_hashes: blocks.map((b) => b.wallet.hash),
      has_idle: s.idle > 0,
      errors: blocks.filter((b) => b.error).length,
    })
    // una volta per analisi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complete])

  const toggleKeep = (id: string) =>
    setKept((k) => {
      const n = new Set(k)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      store.set("icf:kept", [...n])
      track("keep_toggled", { kept: n.has(id), demo })
      return n
    })

  // Stato per chain, aggregato sui wallet: basta un errore per segnalarlo.
  const chainStatus = Object.fromEntries(
    CHAINS.map((c) => {
      if (blocks.length < items.length) return [c.slug, "loading"]
      const st = blocks.map((b) => b.chainStatus[c.slug])
      const v: ChainView = st.includes("error") ? "error" : st.includes("partial") ? "partial" : "ok"
      return [c.slug, v]
    })
  ) as Record<ChainSlug, ChainView>
  const chainErrors = CHAINS.filter((c) => chainStatus[c.slug] === "error").length
  const chainPartial = CHAINS.filter((c) => chainStatus[c.slug] === "partial").length
  const failedWallets = blocks.filter((b) => b.error)
  const fallbackWallets = blocks.filter((b) => !b.error && b.source === "alchemy")
  const empty = complete && balances.length === 0 && positions.length === 0 && failedWallets.length < blocks.length
  const atLeast = complete ? "" : "≥ "

  // Errore totale: rete/server, o nessun wallet leggibile.
  if ((state.phase === "fatal" && !state.fatal?.field) || (complete && blocks.length > 0 && failedWallets.length === blocks.length)) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Non riusciamo a leggere i saldi</AlertTitle>
          <AlertDescription>
            <p>Il servizio dati non risponde. Riprova tra poco o guarda l&apos;esempio.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" onClick={onRetry}>
                <RotateCw /> Riprova
              </Button>
              <Button size="sm" variant="outline" onClick={onDemo}>
                Apri l&apos;esempio
              </Button>
              <Button size="sm" variant="ghost" onClick={onBack}>
                Torna agli indirizzi
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      </main>
    )
  }

  const fetchedAt = blocks.map((b) => b.fetchedAt).sort()[0]
  const historyWallets = blocks
    .filter((b) => !b.error && (b.fungibleIds?.length || b.rest?.length))
    .map((b) => ({ address: b.wallet.address, fungibleIds: b.fungibleIds ?? [], rest: b.rest ?? [], covered: b.covered ?? [] }))

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-6 sm:py-8">
      {/* Testata: indirizzi + unica riga di provenienza della schermata */}
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2">
            <ArrowLeft /> Indirizzi
          </Button>
          {items.map((it) => {
            const b = blocks.find((x) => matches(x, it))
            return (
              <Badge key={it} variant="outline" className="font-mono" title={b?.wallet.address}>
                {b ? (b.wallet.ens ? `${b.wallet.ens} · ${b.wallet.address.slice(0, 6)}…${b.wallet.address.slice(-4)}` : b.wallet.label) : it}
              </Badge>
            )
          })}
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {demo ? `Esempio: snapshot del ${date(fetchedAt)} · ` : ""}
          Saldi e posizioni: Zerion{fallbackWallets.length > 0 && " (Alchemy per " + fallbackWallets.length + " wallet, solo saldi)"} · prezzi e pool:
          DefiLlama · {complete ? `aggiornato alle ${time(fetchedAt)}` : "caricamento in corso"}
          {blocks.length === items.length && ` · ${CHAINS.length - chainErrors} di ${CHAINS.length} chain`}
          {chainPartial > 0 && ` · ${chainPartial} parziali`}
          {chainErrors > 0 && ` · ${chainErrors} con errore`}
          {state.oppsError && " · opportunità non disponibili"}
        </p>
      </header>

      {!complete && <LoadingStrip items={items} blocks={blocks} oppsReady={oppsReady} />}

      {/* Referto: la frase è il protagonista, la barra la prova */}
      <section aria-labelledby="referto" className="flex flex-col gap-5">
        <h2 id="referto" className="sr-only">
          Riepilogo del capitale
        </h2>
        {empty ? (
          <p className="text-2xl font-medium">Nessun token sopra 1 USD su queste chain.</p>
        ) : (
          <>
            <PortfolioChart
              total={blocks.length > 0 ? s.total : null}
              ready={blocks.length === items.length}
              demo={demo}
              wallets={historyWallets}
              walletCount={blocks.length - failedWallets.length}
              meta={
                blocks.length > 0 ? (
                  <>
                    {atLeast}
                    {usdShort(s.total)} USD su {blocks.length - failedWallets.length} wallet · {chains.length} chain
                  </>
                ) : (
                  "Leggo i saldi…"
                )
              }
            />
            <Separator />
            {oppsReady ? (
              s.idle > 0 ? (
                <p className="max-w-3xl text-2xl leading-snug font-medium tracking-tight sm:text-3xl">
                  Di questi, <span className="tabular text-idle">{usdShort(s.idle)} USD</span> non stanno rendendo.{" "}
                  {s.hasRange ? (
                    <>
                      A rischio {riskMax.toLowerCase()} potrebbero fare{" "}
                      <span className="tabular whitespace-nowrap">{rangeShort(s.yieldLo, s.yieldHi)} USD/anno</span>.
                    </>
                  ) : (
                    <>Nessuna pool a rischio {riskMax.toLowerCase()} per questi asset.</>
                  )}
                </p>
              ) : (
                <p className="max-w-3xl text-2xl leading-snug font-medium tracking-tight sm:text-3xl">Tutto il capitale classificato sta già lavorando.</p>
              )
            ) : (
              <div className="flex flex-col gap-2" aria-busy="true">
                <Skeleton className="h-8 w-full max-w-2xl" />
                <Skeleton className="h-8 w-2/3 max-w-xl" />
              </div>
            )}
            <SplitBar total={s.total} working={s.working} idle={s.idle} other={s.other} />
          </>
        )}
        {failedWallets.map((b) => (
          <Alert key={b.wallet.address}>
            <AlertTriangle />
            <AlertTitle>{b.wallet.label}: lettura non riuscita</AlertTitle>
            <AlertDescription>
              <p>Il totale non include questo wallet.</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => retryWallet(b.wallet.address, b.wallet.ens ?? b.wallet.address)}
                disabled={state.retrying.has(b.wallet.address)}
                className="mt-1"
              >
                {state.retrying.has(b.wallet.address) ? <Loader2 className="animate-spin" /> : <RotateCw />} Riprova
              </Button>
            </AlertDescription>
          </Alert>
        ))}
        {fallbackWallets.length > 0 && complete && (
          <Alert>
            <AlertTriangle />
            <AlertTitle>Copertura parziale</AlertTitle>
            <AlertDescription>
              <p>
                Per {fallbackWallets.map((b) => b.wallet.label).join(", ")} leggiamo solo i saldi: alcune posizioni DeFi potrebbero mancare dal
                totale.
              </p>
            </AlertDescription>
          </Alert>
        )}
      </section>

      {!empty && (
        <>
          <Separator />

          {/* Inbox del capitale fermo */}
          <section aria-labelledby="fermo" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="fermo" className="text-lg font-semibold">
                  Capitale fermo
                </h2>
                <p className="tabular text-sm text-muted-foreground">
                  {s.idleBalances.length} asset · {usdShort(s.idle)} USD
                  {oppsReady && s.unpriced > 0 && ` · ${s.unpriced} senza opportunità a rischio ${riskMax.toLowerCase()}`}
                </p>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground" id="risk-label">
                  Rischio massimo
                </span>
                <ToggleGroup
                  type="single"
                  value={riskMax}
                  onValueChange={(v) => {
                    if (!v) return
                    setRiskMax(v as RiskMax)
                    track("risk_filter_changed", { risk: v, demo })
                  }}
                  aria-labelledby="risk-label"
                >
                  <ToggleGroupItem value="Basso">Basso</ToggleGroupItem>
                  <ToggleGroupItem value="Medio">Medio</ToggleGroupItem>
                </ToggleGroup>
              </div>
            </div>
            {oppsReady ? (
              <IdleInbox balances={balances} kept={kept} onToggleKeep={toggleKeep} riskMax={riskMax} opps={state.opps} walletLabel={labelOf} demo={demo} />
            ) : (
              <div className="flex flex-col gap-2" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            )}
          </section>

          <Separator />

          {/* Dove stanno */}
          <section aria-labelledby="dove" className="grid gap-6 lg:grid-cols-2">
            <h2 id="dove" className="sr-only">
              Dove stanno i tuoi soldi
            </h2>
            <Card className="gap-4">
              <CardHeader>
                <CardTitle>Per chain e wallet</CardTitle>
                <CardDescription>Token in wallet e posizioni DeFi</CardDescription>
              </CardHeader>
              <CardContent>{blocks.length ? <ChainBars rows={chains} wallets={wallets} /> : <BarsSkeleton />}</CardContent>
            </Card>
            <Card className="gap-4">
              <CardHeader>
                <CardTitle>Token che pesano di più</CardTitle>
                <CardDescription>Top 10 per valore, fermi in evidenza</CardDescription>
              </CardHeader>
              <CardContent>{blocks.length ? <TokenBars balances={balances} kept={kept} /> : <BarsSkeleton />}</CardContent>
            </Card>
          </section>

          {/* Inventario completo */}
          <section aria-labelledby="inventario" className="flex min-w-0 flex-col gap-3">
            <h2 id="inventario" className="text-lg font-semibold">
              Inventario
            </h2>
            <Tabs defaultValue="token" className="min-w-0">
              <TabsList>
                <TabsTrigger value="token">Token ({balances.length})</TabsTrigger>
                <TabsTrigger value="posizioni">Posizioni DeFi ({positions.length})</TabsTrigger>
                <TabsTrigger value="copertura">Copertura</TabsTrigger>
              </TabsList>
              <TabsContent value="token">
                <TokensTable balances={balances} kept={kept} walletLabel={labelOf} />
              </TabsContent>
              <TabsContent value="posizioni">
                <PositionsTable positions={positions} walletLabel={labelOf} />
              </TabsContent>
              <TabsContent value="copertura">
                <CoverageTable status={chainStatus} />
              </TabsContent>
            </Tabs>
          </section>
        </>
      )}

      <footer className="border-t pt-4 text-xs text-muted-foreground">
        Non è consulenza finanziaria. Le opportunità sono pool pubbliche elencate da DefiLlama; nessuna transazione parte da qui.
      </footer>
    </main>
  )
}

function BarsSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      {[90, 70, 45, 30, 20].map((w) => (
        <Skeleton key={w} className="h-2.5" style={{ width: `${w}%` }} />
      ))}
    </div>
  )
}

function LoadingStrip({ items, blocks, oppsReady }: { items: string[]; blocks: WalletBlock[]; oppsReady: boolean }) {
  const steps = items.map((it) => {
    const b = blocks.find((x) => matches(x, it))
    return { key: it, label: it.startsWith("0x") ? `${it.slice(0, 6)}…${it.slice(-4)}` : it, st: !b ? "loading" : b.error ? "error" : "done" }
  })
  const walletsDone = blocks.length === items.length
  steps.push({ key: "__opps", label: "Opportunità", st: oppsReady ? "done" : walletsDone ? "loading" : "queued" })
  return (
    <ol className="flex flex-wrap gap-x-6 gap-y-1 text-sm" aria-live="polite">
      {steps.map((s) => (
        <li key={s.key} className="flex items-center gap-2 font-mono text-xs">
          {s.st === "queued" && <span className="size-3.5 rounded-full border border-dashed border-muted-foreground" aria-hidden />}
          {s.st === "loading" && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
          {s.st === "done" && <Check className="size-3.5" aria-hidden />}
          {s.st === "error" && <X className="size-3.5 text-destructive" aria-hidden />}
          <span className={s.st === "queued" ? "text-muted-foreground" : ""}>{s.label}</span>
          <span className="sr-only">{s.st === "queued" ? "in coda" : s.st === "loading" ? "in caricamento" : s.st === "error" ? "errore" : "fatto"}</span>
        </li>
      ))}
    </ol>
  )
}
