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
