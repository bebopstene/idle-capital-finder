import "server-only"
import { Redis } from "@upstash/redis"

/**
 * Cache con TTL. Usa Upstash Redis se configurato, altrimenti una Map in memoria
 * (va bene in sviluppo e su una singola istanza).
 */

export const TTL = {
  pools: 60 * 60,
  protocols: 24 * 60 * 60,
  prices: 5 * 60,
  portfolio: 5 * 60,
  ens: 24 * 60 * 60,
} as const

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN })
    : null

type Entry = { value: unknown; expires: number }
const g = globalThis as unknown as { __icfMem?: Map<string, Entry>; __icfInflight?: Map<string, Promise<unknown>> }
const mem = (g.__icfMem ??= new Map())
const inflight = (g.__icfInflight ??= new Map())

export async function cacheGet<T>(key: string): Promise<T | null> {
  const hit = mem.get(key)
  if (hit && hit.expires > Date.now()) return hit.value as T
  if (redis) {
    try {
      const v = await redis.get<T>(key)
      if (v != null) return v
    } catch {
      // la cache non deve mai rompere la richiesta
    }
  }
  return null
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  mem.set(key, { value, expires: Date.now() + ttlSeconds * 1000 })
  if (redis) {
    try {
      await redis.set(key, value, { ex: ttlSeconds })
    } catch {
      // ignora: abbiamo comunque la copia in memoria
    }
  }
}

/** Legge dalla cache o calcola, deduplicando le richieste concorrenti sulla stessa chiave. */
export async function cached<T>(key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
  const hit = await cacheGet<T>(key)
  if (hit != null) return hit
  const running = inflight.get(key)
  if (running) return running as Promise<T>
  const p = load()
    .then(async (v) => {
      await cacheSet(key, v, ttlSeconds)
      return v
    })
    .finally(() => inflight.delete(key))
  inflight.set(key, p)
  return p
}
