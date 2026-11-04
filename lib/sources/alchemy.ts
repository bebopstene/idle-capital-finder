import "server-only"
import { createPublicClient, http, isAddress } from "viem"
import { mainnet } from "viem/chains"
import { normalize } from "viem/ens"
import { CHAINS, type ChainSlug } from "@/lib/chains"
import { cached, TTL } from "@/lib/cache"
import { fetchWithRetry } from "@/lib/http"

const rpcUrl = (sub: string) => `https://${sub}.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`

let ensClient: ReturnType<typeof createPublicClient> | null = null

/** Risolve un nome ENS (cache 24 h). null se non risolto. */
export async function resolveEns(name: string): Promise<string | null> {
  return cached(`ens:v1:${name.toLowerCase()}`, TTL.ens, async () => {
    ensClient ??= createPublicClient({ chain: mainnet, transport: http(rpcUrl("eth-mainnet"), { timeout: 8000, retryCount: 2 }) })
    try {
      const a = await ensClient.getEnsAddress({ name: normalize(name) })
      return a && isAddress(a) ? a.toLowerCase() : null
    } catch {
      return null
    }
  })
}

async function rpc<T>(sub: string, method: string, params: unknown[]): Promise<T> {
  const res = await fetchWithRetry("Alchemy", rpcUrl(sub), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  })
  const json = (await res.json()) as { result?: T; error?: { message: string } }
  if (json.error) throw new Error(`Alchemy: ${json.error.message}`)
  return json.result as T
}

export type RawBalance = { chain: ChainSlug; address: string | null; raw: bigint }

/**
 * Fallback quando Zerion non risponde: solo saldi (nativo + ERC-20), niente posizioni DeFi.
 * Simboli e decimali arrivano poi dai prezzi DefiLlama.
 */
export async function getAlchemyBalances(owner: string): Promise<{ balances: RawBalance[]; failed: ChainSlug[] }> {
  const balances: RawBalance[] = []
  const failed: ChainSlug[] = []
  await Promise.all(
    CHAINS.map(async (c) => {
      try {
        const [native, tokens] = await Promise.all([
          rpc<string>(c.alchemy, "eth_getBalance", [owner, "latest"]),
          rpc<{ tokenBalances: { contractAddress: string; tokenBalance: string | null }[] }>(c.alchemy, "alchemy_getTokenBalances", [owner, "erc20"]),
        ])
        const n = BigInt(native)
        if (n > BigInt(0)) balances.push({ chain: c.slug, address: null, raw: n })
        for (const t of tokens.tokenBalances) {
          const v = t.tokenBalance ? BigInt(t.tokenBalance) : BigInt(0)
          if (v > BigInt(0)) balances.push({ chain: c.slug, address: t.contractAddress.toLowerCase(), raw: v })
        }
      } catch {
        failed.push(c.slug)
      }
    })
  )
  return { balances, failed }
}
