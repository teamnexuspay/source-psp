import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { api } from '../api/client'
import { AccountCard } from '../components/AccountCard'
import { Flag } from '../components/Flag'
import { Amount, Behind, ErrorNote, Screen } from '../components/ui'
import { useDraft } from '../state/draft'
import { fmtLeft, useCountdown } from './QuotePage'

// 07 Review and send. Everything the Sender agrees to on one screen; "Send payment" asks for the
// one-time code (multi-factor authentication), then the PSP runs its fraud checks, debits the
// Sender and sends the pacs.008 to the Source IPS, marked time-critical or not.
export default function ReviewPage() {
  const { draft, update, reset } = useDraft()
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
    onSuccess: (p) => { reset(); nav(`/payments/${p.uetr}`, { replace: true }) },
  })
  if (!account || !country || !offer || !recipient) return <Navigate to="/send/country" replace />
  const expired = left <= 0
  const short = Number(offer.send.amount) > Number(account.available.amount)

  return (
    <Screen step={5} title="Review and send">
      <AccountCard account={account} />
      <dl className="summary">
        <dt>To</dt><dd><Flag code={country.code} /> <strong>{recipient.displayName}</strong> in {country.name}</dd>
        <dt>You send</dt><dd><Amount m={offer.send} /></dd>
        <dt>Total fees</dt><dd><Amount m={offer.totalFeesInSourceCurrency} />, deducted from the amount you send</dd>
        <dt>Exchange rate</dt><dd>{offer.send.currency} 1 = {offer.receive.currency} {Number(offer.rate).toFixed(4)}</dd>
        <dt>They receive exactly</dt><dd className="highlight"><Amount m={offer.receive} strong />, with no extra charges</dd>
      </dl>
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
      <p className={expired || left <= 60 ? 'warn' : 'muted'}>
        {expired ? 'The rate has expired: get a new one before sending.' : `Rate held for ${fmtLeft(left)}.`}
      </p>
      {askOtp && !expired && (
        <form className="otp" onSubmit={(e) => { e.preventDefault(); send.mutate() }}>
          <label className="field">
            <span>Enter the 6-digit code we sent to your phone</span>
            <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} autoFocus
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
          </label>
          <ErrorNote error={send.error} />
          <div className="actions">
            <button type="button" className="secondary" onClick={() => setAskOtp(false)}>Cancel</button>
            <button type="submit" disabled={otp.length !== 6 || send.isPending}>{send.isPending ? 'Sending…' : 'Confirm and send'}</button>
          </div>
        </form>
      )}
      {!askOtp && (
        <div className="actions">
          <button className="secondary" onClick={() => nav(expired ? '/send/quote' : '/send/recipient/confirm')}>{expired ? 'Get a new rate' : 'Back'}</button>
          <button disabled={expired || short} onClick={() => setAskOtp(true)}>Send payment</button>
        </div>
      )}
      <Behind>
        After you confirm, your bank checks the payment for fraud, takes the money from your account and sends an ISO 20022
        pacs.008 to the domestic payment system, which passes it to NexusPay.
      </Behind>
    </Screen>
  )
}
