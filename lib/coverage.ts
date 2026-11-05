import { CHAINS, type ChainSlug } from "@/lib/chains"

/**
 * Copertura per chain, verificata con chiamate reali nello spike del 4 nov 2026
 * (scripts/spike.ts). Aggiornare qui se lo spike dice altro.
 */
export type Coverage = { slug: ChainSlug; name: string; chainId: number; balances: boolean; defi: boolean; lpOnchain: boolean; yieldsPools: boolean; note?: string }

export const COVERAGE: Coverage[] = CHAINS.map((c) => ({
  slug: c.slug,
  name: c.name,
  chainId: c.chainId,
  balances: true,
  defi: true,
  lpOnchain: false,
  yieldsPools: true,
  note:
    c.slug === "berachain"
      ? "Posizioni DeFi elencate da Zerion ma non osservate nei wallet di test; 77 pool su DefiLlama"
      : c.slug === "hyperliquid"
        ? "Solo HyperEVM: i saldi su HyperCore (perp e spot dell'exchange) non sono inclusi"
        : undefined,
}))
