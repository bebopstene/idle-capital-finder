/** localStorage che non rompe mai la pagina (navigazione privata, storage bloccato). */
export const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(key)
      return v == null ? fallback : (JSON.parse(v) as T)
    } catch {
      return fallback
    }
  },
  set(key: string, value: unknown) {
    try {
      // le stringhe restano grezze: lo script del tema in <head> le legge così
      localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value))
    } catch {
      // ignora
    }
  },
}
