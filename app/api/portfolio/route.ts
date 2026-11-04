import { isHexAddress, isDemo, parseAddresses } from "@/lib/addresses"
import { buildSummary, idleKeys, loadOpportunities, loadWallet, makeWallet } from "@/lib/portfolio"
import { resolveEns } from "@/lib/sources/alchemy"
import { refreshPools } from "@/lib/sources/defillama"
import type { StreamBlock, WalletBlock } from "@/lib/types"

export const maxDuration = 60

const enc = new TextEncoder()
const line = (b: StreamBlock) => enc.encode(JSON.stringify(b) + "\n")
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * POST { addresses: string[] } (max 5) → NDJSON in streaming:
 * un blocco "wallet" per wallet appena pronto, poi "opportunities", poi "summary".
 */
export async function POST(req: Request) {
  let body: { addresses?: unknown }
  try {
    body = await req.json()
  } catch {
    return Response.json({ message: "Body JSON non valido" }, { status: 400 })
  }
  if (!Array.isArray(body.addresses) || body.addresses.some((a) => typeof a !== "string")) {
    return Response.json({ message: "Serve { addresses: string[] }" }, { status: 400 })
  }
  const parsed = parseAddresses(body.addresses as string[])
  if (!parsed.ok) return Response.json({ field: parsed.field, message: parsed.message }, { status: 400 })

  if (isDemo(parsed.items)) return demoStream()

  // ENS → indirizzo, prima di aprire lo stream: un nome non risolto è un 400 sul campo.
  const resolved = await Promise.all(
    parsed.items.map(async (item) => ({ item, address: isHexAddress(item) ? item.toLowerCase() : await resolveEns(item) }))
  )
  const unresolved = resolved.find((r) => !r.address)
  if (unresolved) return Response.json({ field: unresolved.item, message: `Il nome "${unresolved.item}" non punta a nessun indirizzo.` }, { status: 400 })
  const wallets = [...new Map(resolved.map((r) => [r.address!, makeWallet(r.address!, isHexAddress(r.item) ? undefined : r.item)])).values()]

  // Le pool servono solo alla fine: le scarichiamo in parallelo ai saldi.
  const poolsWarm = refreshPools().catch(() => undefined)

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const blocks: WalletBlock[] = []
      await Promise.all(
        wallets.map(async (w) => {
          const b = await loadWallet(w)
          blocks.push(b)
          controller.enqueue(line(b))
        })
      )
      await poolsWarm
      const opps = await loadOpportunities(idleKeys(blocks))
      controller.enqueue(line(opps))
      controller.enqueue(line(buildSummary(blocks, opps, false)))
      controller.close()
    },
  })
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } })
}

async function demoStream() {
  const snapshot = (await import("@/data/demo-snapshot.json")).default as unknown as StreamBlock[]
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const b of snapshot) {
        // piccolo ritardo per mostrare il caricamento progressivo anche in demo
        await sleep(b.type === "wallet" ? 450 : 200)
        controller.enqueue(line(b))
      }
      controller.close()
    },
  })
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } })
}
