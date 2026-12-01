import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { api } from '../api/client'
import { Amount, Behind, ErrorNote, Info, Screen, fmtLeft, useCountdown } from '../components/ui'
import { useDraft } from '../state/draft'

// 07 Review and send, laid out as the mock app's "Review transfer": what is sent, to whom, the
// fees deducted, the rate, and exactly what arrives with no extra charges. "Send Payment" asks for
// the one-time code (multi-factor authentication); then the PSP runs its fraud checks, debits the
// Sender and sends the pacs.008 to the Source IPS, marked time-critical or not.
export default function ReviewPage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const { account, country, offer, recipient } = draft
  const [reference, setReference] = useState(draft.reference ?? '')
  const [timeCritical, setTimeCritical] = useState(country?.highPriority ?? false)
  const [otp, setOtp] = useState('')
  const [askOtp, setAskOtp] = useState(false)
  const left = useCountdown(offer?.expiresAt)
  const send = useMutation({
    mutationFn: () => api.pay({ accountId: account!.id, quoteId: offer!.quoteId, lookupId: recipient!.lookupId, details: draft.details ?? {},
      reference: reference || undefined, timeCritical, otp }),
    onSuccess: (p) => nav(`/payments/${p.uetr}`, { replace: true }),
  })
  if (!account || !country || !offer || !recipient) return <Navigate to="/send/country" replace />
  const expired = left <= 0
  const short = Number(offer.send.amount) > Number(account.available.amount)
  const proxy = Object.entries(draft.values ?? {}).filter(([k]) => k !== 'addressTypeCode').map(([, v]) => v).join(' · ')

  return (
    <Screen title="Review transfer">
      <div className="review">
        <div className="row"><span>You're sending:</span><Amount m={offer.send} strong /></div>
        <div className="row"><span>To:</span><span className="right"><strong>{recipient.displayName}</strong><small>{proxy}</small></span></div>
        <hr />
        <div className="row"><span>Total fees:</span><Amount m={offer.totalFeesInSourceCurrency} strong /></div>
        <Info>These will be deducted from the <Amount m={offer.send} /> taken from your account</Info>
        <div className="row small"><span>Converted at exchange rate</span><span>{offer.send.currency} 1 = {offer.receive.currency} {offer.effectiveRate}</span></div>
        <hr />
        <div className="row big"><span>They'll receive exactly:</span><Amount m={offer.receive} strong /></div>
        <Info>They'll see this amount credited to their account, with no extra charges.</Info>
      </div>
      <p className="from">From {account.name} ({account.maskedNumber}) · available <Amount m={account.available} /></p>
      <label className="field">
        <span>Message for the recipient (optional)</span>
        <input maxLength={140} value={reference} onChange={(e) => { setReference(e.target.value); update({ reference: e.target.value }) }} />
      </label>
      {country.highPriority && (
        <label className="check">
          <input type="checkbox" checked={timeCritical} onChange={(e) => setTimeCritical(e.target.checked)} />
          <span>Send instantly (arrives in under 60 seconds, or is cancelled and refunded)</span>
        </label>
      )}
      {short && <p className="error" role="alert">There isn't enough money in {account.name} for this payment.</p>}
      {(expired || left <= 60) && (
        <p className="warn">{expired ? 'The rate has expired: get a new one before sending.' : `Rate held for ${fmtLeft(left)}.`}</p>
      )}
      {askOtp && !expired ? (
        <form className="otp" onSubmit={(e) => { e.preventDefault(); send.mutate() }}>
          <label className="field">
            <span>Enter the 6-digit code we sent to your phone</span>
            <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} autoFocus
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
          </label>
          <ErrorNote error={send.error} />
          <div className="actions stack">
            <button type="submit" className="primary" disabled={otp.length !== 6 || send.isPending}>{send.isPending ? 'Sending…' : 'Confirm and send'}</button>
            <button type="button" className="link" onClick={() => setAskOtp(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="actions stack">
          <button className="primary" disabled={expired || short} onClick={() => setAskOtp(true)}>Send Payment</button>
          <button className="link" onClick={() => nav(expired ? '/send/country' : '/send/recipient/confirm')}>{expired ? 'Get a new rate' : 'Back'}</button>
        </div>
      )}
      {timeCritical && <Info>We'll send your payment immediately. It should normally arrive within 60 seconds.</Info>}
      <Behind>
        After you confirm, your bank checks the payment for fraud, takes the money from your account and sends an ISO 20022
        pacs.008 to the domestic payment system, which passes it to NexusPay.
      </Behind>
    </Screen>
  )
}
