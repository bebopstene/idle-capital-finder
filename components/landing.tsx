"use client"

import { useEffect, useState } from "react"
import { ArrowRight, History, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { CHAINS } from "@/lib/chains"
import { DEMO_ADDRESSES, parseAddresses } from "@/lib/addresses"
import { store } from "@/lib/store"

const short = (a: string) => (a.startsWith("0x") ? `${a.slice(0, 6)}…${a.slice(-4)}` : a)

export function Landing({ onSubmit, serverError }: { onSubmit: (items: string[]) => void; serverError: { field?: string; message: string } | null }) {
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(serverError?.message ?? null)
  const [last, setLast] = useState<string[]>([])

  useEffect(() => {
    const l = store.get<string[]>("icf:last", [])
    setLast(Array.isArray(l) ? l : [])
    if (serverError) setText(store.get<string[]>("icf:last", []).join("\n"))
  }, [serverError])

  const submit = () => {
    const p = parseAddresses(text)
    if (!p.ok) return setError(p.message)
    setError(null)
    onSubmit(p.items)
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-8 px-4 py-14 sm:py-20">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Quanto del tuo capitale sta fermo?</h1>
        <p className="text-muted-foreground">
          Incolla fino a 5 indirizzi. Vedi tutto il capitale, cosa non sta rendendo e dove potrebbe farlo, con il rischio spiegato.
        </p>
      </div>

      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label htmlFor="addresses" className="text-sm font-medium">
          Indirizzi o nomi ENS, uno per riga
        </label>
        <Textarea
          id="addresses"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            if (error) setError(null)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit()
          }}
          placeholder={"0x…\n0x…\nnome.eth"}
          rows={4}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          aria-invalid={!!error}
          aria-describedby={error ? "addr-error" : undefined}
          className="font-mono"
        />
        {error && (
          <p id="addr-error" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="lg">
            Analizza <ArrowRight />
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={() => onSubmit(DEMO_ADDRESSES)}>
            Prova con {DEMO_ADDRESSES[0]}
          </Button>
          {last.length > 0 && (
            <Button type="button" variant="ghost" size="lg" onClick={() => onSubmit(last)} title={last.join(", ")}>
              <History /> Riapri: {last.length === 1 ? short(last[0]) : `${last.length} wallet`}
            </Button>
          )}
        </div>
      </form>

      <div className="flex flex-col gap-2 text-sm text-muted-foreground">
        <p className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          Sola lettura: nessuna connessione del wallet. Gli indirizzi passano a Zerion e Alchemy per leggere i saldi e restano solo in questo
          browser.
        </p>
        <p>
          {CHAINS.length} chain EVM: {CHAINS.map((c) => c.name).join(", ")}. L&apos;esempio usa uno snapshot salvato, non dati in tempo reale.
        </p>
      </div>
    </main>
  )
}
