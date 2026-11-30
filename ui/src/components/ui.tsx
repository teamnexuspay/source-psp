import type { ReactNode } from 'react'
import type { Money } from '../api/types'

// Small shared pieces: the step header, money, and the "behind the scenes" note each screen
// carries in the spec's user journey.

export const STEPS = ['Country', 'Amount', 'Rate', 'Recipient', 'Confirm', 'Review', 'Send'] as const

export function Steps({ at }: { at: number }) {
  return (
    <ol className="steps" aria-label="Progress">
      {STEPS.map((s, i) => (
        <li key={s} className={i < at ? 'done' : i === at ? 'current' : ''} aria-current={i === at ? 'step' : undefined}>
          {s}
        </li>
      ))}
    </ol>
  )
}

export function Screen({ step, title, children }: { step: number; title: string; children: ReactNode }) {
  return (
    <section className="screen">
      <Steps at={step} />
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export function Amount({ m, strong }: { m: Money; strong?: boolean }) {
  const s = `${m.currency} ${Number(m.amount).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  return strong ? <strong className="money">{s}</strong> : <span className="money">{s}</span>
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
