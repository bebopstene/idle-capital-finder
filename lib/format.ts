const it1 = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1, minimumFractionDigits: 0 })
const it0 = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 0 })

/** 48,2k · 1,2 M · 22 mld — abbreviato, cifre tabellari a cura del CSS. */
export function usdShort(v: number): string {
  const a = Math.abs(v)
  if (a >= 1e9) return `${it1.format(v / 1e9)} mld`
  if (a >= 1e6) return `${it1.format(v / 1e6)} M`
  if (a >= 1e3) return `${it1.format(v / 1e3)}k`
  return it0.format(v)
}

export function usdExact(v: number): string {
  return `${new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(v)} USD`
}

export function pct(v: number): string {
  return `${it1.format(v)}%`
}

/** "~380–520" o "~3" se gli estremi coincidono dopo l'arrotondamento. */
export function rangeShort(lo: number, hi: number): string {
  const a = usdShort(lo), b = usdShort(hi)
  return a === b ? `~${a}` : `~${a}–${b}`
}

/** 1.180.423 — intero con separatori, per il totale in evidenza. */
export function usdWhole(v: number): string {
  return it0.format(v)
}
