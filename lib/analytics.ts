"use client"

import posthog from "posthog-js"

/**
 * PostHog, solo se configurato. Mai indirizzi negli eventi: solo gli HMAC
 * calcolati dal server (campo `hash` dei wallet).
 */
let ready = false

export function initAnalytics() {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY
  if (ready || !key || typeof window === "undefined") return
  posthog.init(key, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com",
    autocapture: false,
    capture_pageview: true,
    persistence: "memory",
    ip: false,
    // niente URL con parametri o testo digitato: non contengono indirizzi, ma meglio non rischiare
    mask_all_text: true,
  } as Parameters<typeof posthog.init>[1])
  ready = true
}

export function track(event: string, props: Record<string, unknown> = {}) {
  if (!ready) return
  posthog.capture(event, props)
}
