import { useEffect, useState, type ReactNode } from 'react'
import type { Money } from '../api/types'

// Small shared pieces, styled after the mock app in the NexusPay overview (section 5): a screen
// with a large title, money, info notes, the countdown on a quote, and the "behind the scenes"
// note each screen carries in the spec.

export function Screen({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <section className="screen">
      <h2>{title}</h2>
      {sub && <p className="sub-title">{sub}</p>}
      {children}
    </section>
  )
}

export function Amount({ m, strong }: { m: Money; strong?: boolean }) {
  const s = `${m.currency} ${Number(m.amount).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  return strong ? <strong className="money">{s}</strong> : <span className="money">{s}</span>
}

/** The spec's small "i" notes under a figure, e.g. "These will be deducted from the EUR 100.00…". */
export function Info({ children }: { children: ReactNode }) {
  return (
    <p className="info"><span className="info-i" aria-hidden>i</span><span>{children}</span></p>
  )
}

export function Behind({ children }: { children: ReactNode }) {
  return (
    <details className="behind">
      <summary>Behind the scenes</summary>
      <div>{children}</div>
    </details>
  )
}

export function ErrorNote({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null
  return (
    <p className="error" role="alert">
      {error instanceof Error ? error.message : String(error)}
      {onRetry && <> <button type="button" className="link" onClick={onRetry}>Retry</button></>}
    </p>
  )
}

/** Seconds left until an ISO time, ticking every second. */
export function useCountdown(until?: string) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return until ? Math.max(0, Math.floor((Date.parse(until) - now) / 1000)) : 0
}

export const fmtLeft = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** "9:51am today", as the spec writes a quote's validity. */
export const fmtUntil = (iso: string) =>
  `${new Date(iso).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase()} today`

/** The value after it has stopped changing for `ms`, so typing doesn't ask for a quote per key. */
export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}
