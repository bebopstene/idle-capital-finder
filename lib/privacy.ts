import "server-only"
import { createHmac } from "node:crypto"

/** HMAC-SHA256 dell'indirizzo: l'unico identificativo che finisce in log, cache e analytics. */
export function addressHash(address: string): string {
  const secret = process.env.ADDRESS_HASH_SECRET
  if (!secret) throw new Error("ADDRESS_HASH_SECRET mancante")
  return createHmac("sha256", secret).update(address.toLowerCase()).digest("hex").slice(0, 32)
}
