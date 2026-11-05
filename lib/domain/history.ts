export type Point = [number, number]

/**
 * Somma gli storici di più wallet su una griglia comune: la serie con più punti fa da base,
 * per le altre vale l'ultimo valore noto (0 prima del loro primo punto: il wallet non aveva nulla).
 */
export function sumSeries(series: Point[][]): Point[] {
  const list = series.filter((s) => s.length > 0).map((s) => [...s].sort((a, b) => a[0] - b[0]))
  if (list.length === 0) return []
  const base = list.reduce((a, b) => (b.length > a.length ? b : a))
  return base.map(([t]) => {
    let sum = 0
    for (const s of list) {
      let v = 0
      for (const [ts, val] of s) {
        if (ts > t) break
        v = val
      }
      sum += v
    }
    return [t, sum] as Point
  })
}

/** Variazione tra il primo e l'ultimo punto (o un punto scelto). */
export function changeOf(points: Point[], at = points.length - 1): { abs: number; pct: number | null } {
  if (points.length < 2) return { abs: 0, pct: null }
  const first = points[0][1]
  const v = points[Math.max(0, Math.min(at, points.length - 1))][1]
  return { abs: v - first, pct: first > 0 ? ((v - first) / first) * 100 : null }
}

/** Valore di una serie al tempo t, interpolato tra i due punti vicini; fuori dai bordi, il bordo. */
export function valueAt(series: Point[], t: number): number {
  if (series.length === 0) return 0
  if (t <= series[0][0]) return series[0][1]
  for (let i = 1; i < series.length; i++) {
    const [t1, v1] = series[i]
    if (t <= t1) {
      const [t0, v0] = series[i - 1]
      return t1 === t0 ? v1 : v0 + ((v1 - v0) * (t - t0)) / (t1 - t0)
    }
  }
  return series[series.length - 1][1]
}

/** Quantità attuali × prezzi storici sulla griglia data. I token senza prezzi storici restano fuori. */
export function restSeries(grid: number[], rest: [string, number][], prices: Map<string, Point[]>): Point[] {
  const withPrices = rest.filter(([coin]) => (prices.get(coin)?.length ?? 0) > 0)
  return grid.map((t) => [t, withPrices.reduce((s, [coin, qty]) => s + qty * valueAt(prices.get(coin)!, t), 0)] as Point)
}

/** Somma punto per punto su griglie uguali. */
export function addSeries(a: Point[], b: Point[]): Point[] {
  if (a.length === 0) return b
  if (b.length === 0) return a
  return a.map(([t, v]) => [t, v + valueAt(b, t)] as Point)
}

/**
 * Sposta la serie di una costante perché l'ultimo punto sia il totale dell'app: copre il residuo
 * (prezzi Zerion vs DefiLlama, token minori non ricostruiti). Mai sotto zero.
 */
export function anchorTo(points: Point[], total: number): Point[] {
  if (points.length === 0) return points
  const delta = total - points[points.length - 1][1]
  return points.map(([t, v]) => [t, Math.max(0, v + delta)] as Point)
}
