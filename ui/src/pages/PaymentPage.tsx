import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api/client'
import { Amount, Behind, ErrorNote, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

const FINAL = new Set(['ACCC', 'RJCT', 'BLCK'])

// 08 Payment in flight, then 09 Payment arrived (or the rejection and refund), as in the mock app.
// Polls the service, which learns the result from the pacs.002 that flows back through the Source IPS.
export default function PaymentPage() {
  const { uetr = '' } = useParams()
  const { reset } = useDraft()
  useEffect(() => { reset() }, [reset])
  const { data: p, error } = useQuery({
    queryKey: ['payment', uetr],
    queryFn: () => api.payment(uetr),
    refetchInterval: (q) => (q.state.data && FINAL.has(q.state.data.status) ? false : 1000),
  })
  if (error) return <Screen title="Payment"><ErrorNote error={error} /></Screen>
  if (!p) return <Screen title="Payment"><p className="muted">Loading…</p></Screen>

  if (p.status === 'ACCC') {
    return (
      <section className="screen result" role="status">
        <svg className="result-icon" viewBox="0 0 96 96" aria-hidden>
          <circle cx="48" cy="48" r="40" fill="none" stroke="var(--ok)" strokeWidth="6" />
          <path d="M28 50l14 14 30-32" fill="none" stroke="var(--ok)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <h2>Your payment has arrived</h2>
        <p>{p.displayName} received exactly <Amount m={p.receive} /></p>
        <p className="ref">Reference {p.uetr}</p>
        <div className="actions stack"><Link className="button primary" to="/send/country">Back to My Account</Link></div>
        <Behind>The pacs.002 came back with ACCC: the recipient has been credited and notified.</Behind>
      </section>
    )
  }
  if (p.status === 'RJCT' || p.status === 'BLCK') {
    return (
      <section className="screen result" role="alert">
        <svg className="result-icon" viewBox="0 0 96 96" aria-hidden>
          <circle cx="48" cy="48" r="40" fill="none" stroke="var(--bad)" strokeWidth="6" />
          <path d="M48 26v28M48 66v2" fill="none" stroke="var(--bad)" strokeWidth="8" strokeLinecap="round" />
        </svg>
        <h2>Your payment didn't go through</h2>
        <p>{p.reasonText ?? 'The payment was rejected.'}{p.reasonCode ? ` (${p.reasonCode})` : ''}</p>
        <p>{p.refunded ? <>We have returned <Amount m={p.send} /> to your account.</> : 'Your money will be returned to your account.'}</p>
        <p className="ref">Reference {p.uetr}</p>
        <div className="actions stack"><Link className="button primary" to="/send/country">Back to My Account</Link></div>
        <Behind>If a payment is rejected at any point it is reversed and the funds go back to you.</Behind>
      </section>
    )
  }
  return (
    <section className="screen result" role="status" aria-live="polite">
      <div className="sending" aria-hidden>{Array.from({ length: 8 }, (_, i) => <span key={i} style={{ transform: `rotate(${i * 45}deg)` }} />)}</div>
      <h2>We are sending your payment now</h2>
      <p>This normally takes less than 60 seconds.</p>
      <p className="ref">{p.status === 'PENDING' ? `${p.displayName}'s bank is processing it.` : 'Passing it to NexusPay…'}</p>
      <Behind>
        Once the domestic payment system has processed the first leg, the Source Gateway passes the payment to the
        Destination Gateway, which starts the second leg. Each state change is recorded on the NexusPay ledger.
      </Behind>
    </section>
  )
}
