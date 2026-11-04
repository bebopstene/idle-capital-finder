import { chainById, tokenKey } from "@/lib/chains"
import { opportunitiesFor } from "@/lib/domain/opportunities"
import { loadOpportunities } from "@/lib/portfolio"
import type { RiskMax } from "@/lib/types"

/** GET ?chainId=8453&token=0x…&risk=Basso|Medio → fino a 3 opportunità. */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const chain = chainById(Number(url.searchParams.get("chainId")))
  const token = url.searchParams.get("token") ?? ""
  const risk: RiskMax = url.searchParams.get("risk") === "Basso" ? "Basso" : "Medio"
  if (!chain) return Response.json({ field: "chainId", message: "Chain non supportata" }, { status: 400 })
  if (!/^0x[0-9a-fA-F]{40}$/.test(token)) return Response.json({ field: "token", message: "Indirizzo del token non valido" }, { status: 400 })
  const key = tokenKey(chain.slug, token)
  const block = await loadOpportunities([key])
  if (block.error) return Response.json({ message: block.error }, { status: 502 })
  return Response.json({ tokenKey: key, opportunities: opportunitiesFor(block.byToken[key], risk), fetchedAt: block.fetchedAt })
}
