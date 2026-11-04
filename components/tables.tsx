"use client"

import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { CHAINS, chainBySlug, type ChainSlug } from "@/lib/chains"
import { isIdle } from "@/lib/domain/classify"
import type { Balance, ChainStatus, Position } from "@/lib/types"
import { pct, usdShort } from "@/lib/format"

const categoryLabel = { stable: "Stablecoin", bluechip: "Blue chip", yielding: "Già a rendimento", altcoin: "Altcoin (fuori scope)" }

export function TokensTable({ balances, kept, walletLabel }: { balances: Balance[]; kept: Set<string>; walletLabel: (a: string) => string }) {
  const rows = [...balances].sort((a, b) => b.valueUsd - a.valueUsd)
  if (rows.length === 0) return <p className="py-6 text-sm text-muted-foreground">Nessun token sopra 1 USD.</p>
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Token</TableHead>
          <TableHead>Chain</TableHead>
          <TableHead>Wallet</TableHead>
          <TableHead>Tipo</TableHead>
          <TableHead>Stato</TableHead>
          <TableHead className="text-right">Valore (USD)</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((t) => {
          const idle = isIdle(t) && !kept.has(t.id)
          return (
            <TableRow key={t.id}>
              <TableCell className="font-medium">{t.symbol}</TableCell>
              <TableCell>{chainBySlug(t.chain).name}</TableCell>
              <TableCell>{walletLabel(t.wallet)}</TableCell>
              <TableCell className="text-muted-foreground">{categoryLabel[t.category]}</TableCell>
              <TableCell>
                {idle ? (
                  <span className="inline-flex items-center gap-1.5 text-idle">
                    <span className="size-2 rounded-full bg-idle" aria-hidden /> Fermo
                  </span>
                ) : kept.has(t.id) ? (
                  <span className="text-muted-foreground">Tenuto apposta</span>
                ) : t.category === "yielding" ? (
                  "Al lavoro"
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="tabular text-right">{usdShort(t.valueUsd)}</TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

export function PositionsTable({ positions, walletLabel }: { positions: Position[]; walletLabel: (a: string) => string }) {
  if (positions.length === 0) return <p className="py-6 text-sm text-muted-foreground">Nessuna posizione DeFi trovata su queste chain.</p>
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Protocollo</TableHead>
          <TableHead>Tipo</TableHead>
          <TableHead>Posizione</TableHead>
          <TableHead>Chain</TableHead>
          <TableHead>Wallet</TableHead>
          <TableHead className="text-right">APY attuale</TableHead>
          <TableHead className="text-right">Valore (USD)</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {positions.map((p) => (
          <TableRow key={p.id} className="align-top">
            <TableCell className="font-medium">{p.protocol}</TableCell>
            <TableCell>
              <Badge variant="outline">{p.type}</Badge>
            </TableCell>
            <TableCell className="whitespace-normal">
              <div className="flex min-w-48 flex-col gap-0.5">
                <span>{p.label}</span>
                {p.legs && (
                  <span className="tabular text-xs text-muted-foreground">{p.legs.map((l) => `${l.symbol} ${usdShort(l.valueUsd)}`).join(" + ")}</span>
                )}
              </div>
            </TableCell>
            <TableCell>{chainBySlug(p.chain).name}</TableCell>
            <TableCell>{walletLabel(p.wallet)}</TableCell>
            <TableCell className="tabular text-right">{p.apy == null ? "—" : pct(p.apy)}</TableCell>
            <TableCell className="tabular text-right">{p.isDebt ? `−${usdShort(p.valueUsd)}` : usdShort(p.valueUsd)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export type ChainView = ChainStatus | "loading"

const statusLabel: Record<ChainView, string> = {
  loading: "In caricamento",
  ok: "Saldi e posizioni",
  partial: "Solo saldi: posizioni non disponibili",
  unsupported: "Non supportata",
  error: "Errore di lettura",
}

export function CoverageTable({ status }: { status: Record<ChainSlug, ChainView> }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Chain</TableHead>
          <TableHead>Chain ID</TableHead>
          <TableHead>Copertura</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {CHAINS.map((c) => (
          <TableRow key={c.slug}>
            <TableCell className="font-medium">{c.name}</TableCell>
            <TableCell className="tabular text-muted-foreground">{c.chainId}</TableCell>
            <TableCell className={status[c.slug] === "error" ? "text-destructive" : status[c.slug] === "partial" ? "text-idle" : ""}>
              {statusLabel[status[c.slug]]}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
