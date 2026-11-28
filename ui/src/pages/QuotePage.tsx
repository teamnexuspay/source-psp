import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { api } from '../api/client'
import { Amount, Behind, ErrorNote, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

// 03 See fees and rate. NexusPay returns one quote per FX provider the PSP has a relationship
// with; the PSP takes the tightest spread (the highest rate) and must show the fees, the rate
// after fees, how long the quote is valid and exactly what arrives.
export default function QuotePage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const req = draft.amount
  const { data, isFetching, error, refetch } = useQuery({
    queryKey: ['quotes', req],
    queryFn: () => api.quotes(req!),
    enabled: !!req,
    staleTime: Infinity,
  })
  const offer = data?.chosen
  const left = useCountdown(offer?.expiresAt)
  if (!draft.country || !req || !req.accountId) return <Navigate to="/send/amount" replace />

  return (
    <Screen step={2} title="Fees and exchange rate">
      {isFetching && <p className="muted">Getting rates from NexusPay…</p>}
      <ErrorNote error={error} />
      {offer && (
        <>
          <dl className="summary">
            <dt>You send</dt><dd><Amount m={offer.send} /></dd>
            <dt>Fees deducted</dt><dd><Amount m={offer.totalFeesInSourceCurrency} /></dd>
            <dd className="sub">our fee <Amount m={offer.sourcePspFee} /> · recipient's bank <Amount m={offer.destinationPspFee} /></dd>
            <dt>Exchange rate</dt><dd>{offer.send.currency} 1 = {offer.receive.currency} {Number(offer.rate).toFixed(4)}</dd>
            <dt>Rate after fees</dt><dd>{offer.send.currency} 1 = {offer.receive.currency} {offer.effectiveRate}</dd>
            <dt>They receive exactly</dt><dd className="highlight"><Amount m={offer.receive} strong /></dd>
          </dl>
          {req.amountType === 'RECEIVE' && offer.receive.amount !== req.amount && (
            <p className="muted">
              That is {offer.receive.currency} {(Number(offer.receive.amount) - Number(req.amount)).toFixed(2)} more than you asked for:
              the smallest amount in {offer.send.currency} gets just over your figure because of rounding.
            </p>
          )}
          <p className={left <= 60 ? 'warn' : 'muted'}>
            {left > 0 ? `This rate is held for ${fmtLeft(left)} (until ${new Date(offer.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}).` : 'This rate has expired.'}
          </p>
          <details className="offers">
            <summary>{data!.offers.length} providers quoted: we picked the best rate</summary>
            <table>
              <thead><tr><th>Provider</th><th>Rate</th><th>Spread</th><th>They receive</th></tr></thead>
              <tbody>
                {data!.offers.map((o) => (
                  <tr key={o.quoteId} className={o.quoteId === offer.quoteId ? 'best' : ''}>
                    <td>{o.fxpName}{o.quoteId === offer.quoteId ? ' ✓' : ''}</td>
                    <td>{o.rate}</td>
                    <td>{o.spreadBps !== undefined ? `${o.spreadBps} bps` : '–'}</td>
                    <td><Amount m={o.receive} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data!.referenceRate && <p className="muted">Spread against the mid-market rate {data!.referenceRate}.</p>}
          </details>
        </>
      )}
      <div className="actions">
        <button className="secondary" onClick={() => nav('/send/amount')}>Change amount</button>
        {offer && left <= 0
          ? <button onClick={() => refetch()}>Get a new rate</button>
          : <button disabled={!offer} onClick={() => { update({ offer, offers: data!.offers, referenceRate: data!.referenceRate }); nav('/send/recipient') }}>Continue</button>}
      </div>
      <Behind>
        NexusPay returns quotes only from FX providers your bank already has a relationship with, each valid for 10 minutes.
        The rate here is the provider's rate; there are no hidden charges on top of the fees shown.
      </Behind>
    </Screen>
  )
}

export function useCountdown(until?: string) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return until ? Math.max(0, Math.floor((Date.parse(until) - now) / 1000)) : 0
}

export const fmtLeft = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
