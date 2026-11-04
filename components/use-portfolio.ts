"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { Opportunity, StreamBlock, SummaryBlock, WalletBlock } from "@/lib/types"

export type Phase = "loading" | "opportunities" | "done" | "fatal"

export type PortfolioState = {
  /** input dell'utente (indirizzi o ENS), in ordine */
  items: string[]
  wallets: WalletBlock[]
  opps: Record<string, Opportunity[]>
  oppsError?: string
  summary?: SummaryBlock
  phase: Phase
  fatal?: { message: string; field?: string }
  /** wallet in corso di "Riprova" */
  retrying: Set<string>
}

async function* readNdjson(res: Response): AsyncGenerator<StreamBlock> {
  const reader = res.body!.getReader()
  const dec = new TextDecoder()
  let buf = ""
  for (;;) {
    const { value, done } = await reader.read()
    if (value) buf += dec.decode(value, { stream: true })
    let i: number
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim()
      buf = buf.slice(i + 1)
      if (line) yield JSON.parse(line) as StreamBlock
    }
    if (done) break
  }
  if (buf.trim()) yield JSON.parse(buf) as StreamBlock
}

async function post(addresses: string[], signal: AbortSignal) {
  const res = await fetch("/api/portfolio", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ addresses }),
    signal,
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string; field?: string }
    throw Object.assign(new Error(body.message ?? `Errore ${res.status}`), { field: body.field })
  }
  return res
}

/** Legge /api/portfolio in streaming e accumula i blocchi. */
export function usePortfolio(items: string[], runId: number) {
  const [state, setState] = useState<PortfolioState>({ items, wallets: [], opps: {}, phase: "loading", retrying: new Set() })
  const abort = useRef<AbortController | null>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    abort.current = ctrl
    setState({ items, wallets: [], opps: {}, phase: "loading", retrying: new Set() })
    ;(async () => {
      try {
        const res = await post(items, ctrl.signal)
        for await (const b of readNdjson(res)) {
          if (ctrl.signal.aborted) return
          setState((s) => {
            if (b.type === "wallet") return { ...s, wallets: [...s.wallets, b] }
            if (b.type === "opportunities") return { ...s, opps: b.byToken, oppsError: b.error, phase: "opportunities" }
            if (b.type === "summary") return { ...s, summary: b, phase: "done" }
            if (b.type === "error") return { ...s, phase: "fatal", fatal: { message: b.message, field: b.field } }
            return s
          })
        }
        setState((s) => (s.phase === "done" || s.phase === "fatal" ? s : { ...s, phase: "done" }))
      } catch (e) {
        if (ctrl.signal.aborted) return
        const err = e as Error & { field?: string }
        setState((s) => ({ ...s, phase: "fatal", fatal: { message: err.message || "Errore di rete", field: err.field } }))
      }
    })()
    return () => ctrl.abort()
    // items è stabile per runId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId])

  /** "Riprova" su un singolo wallet in errore: rilegge solo quello e unisce il risultato. */
  const retryWallet = useCallback(async (address: string, input: string) => {
    setState((s) => ({ ...s, retrying: new Set(s.retrying).add(address) }))
    try {
      const res = await post([input], new AbortController().signal)
      for await (const b of readNdjson(res)) {
        setState((s) => {
          if (b.type === "wallet") return { ...s, wallets: s.wallets.map((w) => (w.wallet.address === address ? b : w)) }
          if (b.type === "opportunities") return { ...s, opps: { ...s.opps, ...b.byToken } }
          return s
        })
      }
    } catch {
      // resta in errore: l'utente può riprovare
    } finally {
      setState((s) => {
        const r = new Set(s.retrying)
        r.delete(address)
        return { ...s, retrying: r }
      })
    }
  }, [])

  return { state, retryWallet }
}
