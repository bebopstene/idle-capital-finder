export const MAX_ADDRESSES = 5

export type ParsedInput = { ok: true; items: string[] } | { ok: false; field?: string; message: string }

const HEX = /^0x[0-9a-fA-F]{40}$/
const ENS = /^[\p{L}\p{N}_-]+(\.[\p{L}\p{N}_-]+)*\.eth$/u

export const isHexAddress = (s: string) => HEX.test(s)
export const isEnsName = (s: string) => ENS.test(s.toLowerCase())

/** Validazione lato client e server: fino a 5 indirizzi 0x o nomi ENS, uno per riga. */
export function parseAddresses(input: string | string[]): ParsedInput {
  const lines = (Array.isArray(input) ? input : input.split(/[\n,;\s]+/)).map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0) return { ok: false, message: "Incolla almeno un indirizzo." }
  if (lines.length > MAX_ADDRESSES) return { ok: false, message: `Massimo ${MAX_ADDRESSES} indirizzi.` }
  const bad = lines.find((l) => !isHexAddress(l) && !isEnsName(l))
  if (bad) return { ok: false, field: bad, message: `"${bad}" non è un indirizzo 0x né un nome ENS.` }
  const items = [...new Set(lines.map((l) => l.toLowerCase()))]
  return { ok: true, items }
}

/** Indirizzi demo: vengono serviti da uno snapshot nel repo, senza chiamare le API. */
export const DEMO_ADDRESSES = ["vitalik.eth"]
export const isDemo = (items: string[]) => items.length === DEMO_ADDRESSES.length && items.every((a, i) => a === DEMO_ADDRESSES[i])
