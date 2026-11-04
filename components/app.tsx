"use client"

import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Landing } from "@/components/landing"
import { Dashboard } from "@/components/dashboard"
import { initAnalytics, track } from "@/lib/analytics"
import { isDemo } from "@/lib/addresses"
import { store } from "@/lib/store"

export function App() {
  const [items, setItems] = useState<string[] | null>(null)
  const [runId, setRunId] = useState(0)
  const [fieldError, setFieldError] = useState<{ field?: string; message: string } | null>(null)
  const [dark, setDark] = useState(true)

  useEffect(() => {
    initAnalytics()
    setDark(document.documentElement.classList.contains("dark"))
  }, [])

  const toggleTheme = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle("dark", next)
    store.set("icf:theme", next ? "dark" : "light")
  }

  const start = (list: string[]) => {
    setFieldError(null)
    if (!isDemo(list)) store.set("icf:last", list)
    track("analysis_started", { wallets: list.length, demo: isDemo(list) })
    setItems(list)
    setRunId((n) => n + 1)
    window.scrollTo({ top: 0 })
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 pt-3">
          <button
            type="button"
            onClick={() => setItems(null)}
            className="flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold tracking-tight"
          >
            <span className="size-2.5 rounded-full bg-idle" aria-hidden />
            Idle Capital Finder
          </button>
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={dark ? "Passa al tema chiaro" : "Passa al tema scuro"}>
            {dark ? <Sun /> : <Moon />}
          </Button>
        </div>
        {items == null ? (
          <Landing onSubmit={start} serverError={fieldError} />
        ) : (
          <Dashboard
            key={runId}
            items={items}
            runId={runId}
            onBack={() => setItems(null)}
            onRetry={() => setRunId((n) => n + 1)}
            onDemo={() => start(["vitalik.eth"])}
            onFieldError={(e) => {
              setFieldError(e)
              setItems(null)
            }}
          />
        )}
      </div>
    </TooltipProvider>
  )
}
