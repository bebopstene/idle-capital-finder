import "server-only"

export class SourceError extends Error {
  constructor(
    public source: string,
    public status: number | null,
    message: string
  ) {
    super(message)
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * fetch con timeout per tentativo e backoff esponenziale su 429/503 (e errori di rete),
 * rispettando `Retry-After`. Massimo 3 tentativi.
 */
export async function fetchWithRetry(
  source: string,
  url: string,
  init: RequestInit & { timeoutMs?: number; attempts?: number } = {}
): Promise<Response> {
  const { timeoutMs = 8000, attempts = 3, ...rest } = init
  let lastErr: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { ...rest, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" })
      if (res.ok) return res
      if ((res.status === 429 || res.status === 503 || res.status === 202) && i < attempts - 1) {
        const ra = Number(res.headers.get("retry-after"))
        await sleep(Number.isFinite(ra) && ra > 0 ? Math.min(ra * 1000, 6000) : 500 * 2 ** i)
        continue
      }
      throw new SourceError(source, res.status, `${source} ha risposto ${res.status}`)
    } catch (e) {
      lastErr = e
      if (e instanceof SourceError) throw e
      if (i < attempts - 1) await sleep(500 * 2 ** i)
    }
  }
  const msg = lastErr instanceof Error && lastErr.name === "TimeoutError" ? `${source}: timeout` : `${source}: errore di rete`
  throw new SourceError(source, null, msg)
}
