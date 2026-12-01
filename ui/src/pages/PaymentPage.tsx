import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api/client'
import { Amount, Behind, ErrorNote, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

const FINAL = new Set(['ACCC', 'RJCT', 'BLCK'])

// 08 Payment in flight, then 09 Payment arrived (or the rejection and refund). Polls the service,
// which learns the result from the pacs.002 that flows back through the Source IPS.
export default function PaymentPage() {
  const { uetr = '' } = useParams()
  const { reset } = useDraft()
  useEffect(() => { reset() }, [reset])
  const { data: p, error } = useQuery({
    queryKey: ['payment', uetr],
    queryFn: () => api.payment(uetr),
    refetchInterval: (q) => (q.state.data && FINAL.has(q.state.data.status) ? false : 1000),
  })
  if (error) return <Screen step={6} title="Payment"><ErrorNote error={error} /></Screen>
  if (!p) return <Screen step={6} title="Payment"><p className="muted">Loading…</p></Screen>

  if (p.status === 'ACCC') {
    return (
      <Screen step={7} title="Payment Successful">
        <div className="result ok" role="status">
          <div className="icon" aria-hidden>✓</div>
          <p><strong>{p.displayName}</strong> received exactly <Amount m={p.receive} strong />.</p>
        </div>
        <Facts p={p} />
        <div className="actions">
          <Link className="button" to="/send/country">Send another payment</Link>
        </div>
        <Behind>The pacs.002 came back with ACCC: the Recipient has been credited and notified.</Behind>
      </Screen>
    )
  }
  if (p.status === 'RJCT' || p.status === 'BLCK') {
    return (
      <Screen step={7} title="The payment didn't go through">
        <div className="result bad" role="alert">
          <div className="icon" aria-hidden>!</div>
          <p>{p.reasonText ?? 'The payment was rejected.'}{p.reasonCode ? ` (${p.reasonCode})` : ''}</p>
          <p>{p.refunded ? <>We have returned <Amount m={p.send} /> to your account.</> : 'Your money will be returned to your account.'}</p>
        </div>
        <Facts p={p} />
        <div className="actions"><Link className="button" to="/send/country">Try again</Link></div>
        <Behind>If a payment is rejected at any point it is reversed and the funds go back to you.</Behind>
      </Screen>
    )
  }
  return (
    <Screen step={6} title="We are sending your payment now">
      <div className="result pending" role="status" aria-live="polite">
        <div className="spinner" aria-hidden />
        <p>This normally takes less than 60 seconds.</p>
        <p className="muted">{p.status === 'PENDING' ? `${p.displayName}'s bank is processing it.` : 'Passing it to NexusPay…'}</p>
      </div>
      <Facts p={p} />
      <Behind>
        Once the domestic payment system has processed the first leg, the Source Gateway passes the payment to the
        Destination Gateway, which starts the second leg. Each state change is recorded on the NexusPay ledger.
      </Behind>
    </Screen>
  )
}

function Facts({ p }: { p: { uetr: string; send: { amount: string; currency: string }; receive: { amount: string; currency: string }; submittedAt: string } }) {
  return (
    <dl className="summary small">
      <dt>You sent</dt><dd><Amount m={p.send} /></dd>
      <dt>Sent at</dt><dd>{new Date(p.submittedAt).toLocaleString()}</dd>
      <dt>Reference</dt><dd><code>{p.uetr}</code></dd>
    </dl>
  )
}
