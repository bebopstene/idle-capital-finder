import { getProtocols, refreshPools } from "@/lib/sources/defillama"

/** Scalda la cache delle pool (cron Vercel, ogni ora). */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 })
  await Promise.all([refreshPools(), getProtocols()])
  return Response.json({ ok: true, at: new Date().toISOString() })
}
