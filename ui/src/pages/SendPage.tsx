import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api/client'
import type { Account, Country, QuoteRequest } from '../api/types'
import { Dropdown } from '../components/Dropdown'
import { Flag } from '../components/Flag'
import { Amount, Behind, ErrorNote, Screen, fmtUntil, useCountdown, useDebounced } from '../components/ui'
import { useDraft } from '../state/draft'

const AMOUNT = /^[0-9]+(\.[0-9]{1,2})?$/

// Screens 01–03 of the overview's user journey, on one screen as in the mock app:
// 01 choose the country, 02 enter EITHER the amount to send OR the exact amount to arrive,
// 03 see the fees deducted, the exchange rate after fees, how long the quote is valid and exactly
// what arrives. The account (the "From" box) fixes the source country and currency.
export default function SendPage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => api.accounts() })
  const countries = useQuery({ queryKey: ['countries'], queryFn: () => api.countries() })
  const list = accounts.data ?? []
  const account = draft.account && list.find((a) => a.id === draft.account!.id)
  const destinations = (countries.data ?? []).filter((c) => c.code !== account?.country)
  const country = draft.country && destinations.find((c) => c.code === draft.country!.code)

  useEffect(() => {
    if (list.length > 0 && !account) update({ account: list[0] }) // start from the first account; "From" changes it
    else if (account && account !== draft.account) update({ account }) // refresh the balance
  }, [accounts.data])

  // The field the Sender typed in leads; the other one shows the quote's answer.
  const [lead, setLead] = useState<'SEND' | 'RECEIVE'>(draft.amount?.amountType ?? 'SEND')
  const [text, setText] = useState(draft.amount?.amount ?? '')
  // Both debounced together, so switching fields never asks for a quote with the other field's figure.
  const [dLead, typed] = useDebounced(`${lead}|${text.trim()}`, 500).split('|') as ['SEND' | 'RECEIVE', string]
  const valid = AMOUNT.test(typed) && Number(typed) > 0
  const req: QuoteRequest | undefined = account && country && valid
    ? { accountId: account.id, destinationCountry: country.code, amountType: dLead, amount: Number(typed).toFixed(2) }
    : undefined
  const quote = useQuery({ queryKey: ['quotes', req], queryFn: () => api.quotes(req!), enabled: !!req, staleTime: Infinity })
  const offer = req ? quote.data?.chosen : undefined
  const left = useCountdown(offer?.expiresAt)

  const later = { amount: undefined, offer: undefined, offers: undefined, addressType: undefined, values: undefined,
    recipient: undefined, details: undefined }
  const pickAccount = (a: Account) => {
    if (a.id !== draft.account?.id) update({ account: a, country: draft.country?.code === a.country ? undefined : draft.country, ...later })
  }
  const pickCountry = (c: Country) => { if (c.code !== draft.country?.code) update({ country: c, ...later }) }
  const edit = (which: 'SEND' | 'RECEIVE', v: string) => { setLead(which); setText(v) }
  const shown = (which: 'SEND' | 'RECEIVE') =>
    which === lead ? text : offer ? (which === 'SEND' ? offer.send.amount : offer.receive.amount) : ''
  const overLimit = country?.maxAmount && offer && Number(offer.receive.amount) > Number(country.maxAmount)

  return (
    <Screen title="Send Money">
      <div className="tabs" role="tablist">
        <span role="tab" aria-selected="true" className="on">International</span>
        <span role="tab" aria-selected="false" aria-disabled="true" title="Domestic payments don't go through NexusPay">Domestic</span>
      </div>
      <ErrorNote error={accounts.error ?? countries.error} onRetry={() => { void accounts.refetch(); void countries.refetch() }} />
      {(accounts.isFetching || countries.isFetching) && !(accounts.data && countries.data) && <p className="muted">Loading…</p>}
      {list.length > 0 && (
        <Dropdown label="From" items={list} value={account} keyOf={(a) => a.id} onChange={pickAccount}
          placeholder="Choose the account to pay from"
          render={(a) => (
            <span className="opt"><Flag code={a.country} />
              <span><strong>{a.name}</strong>
                <small>{a.maskedNumber} · available <Amount m={a.available} /></small></span>
            </span>
          )} />
      )}
      {account && countries.data && (
        <Dropdown label="Country" items={destinations} value={country} keyOf={(c) => c.code} onChange={pickCountry}
          placeholder="Choose a country"
          render={(c) => (
            <span className="opt"><Flag code={c.code} />
              <span><strong>{c.name}</strong>
                <small>{c.currencyName ?? c.currency} ({c.currency}){c.highPriority ? ' · arrives in seconds' : ''}</small></span>
            </span>
          )} />
      )}
      {account && country && (
        <>
          <label className="ofield">
            <span className="ofield-label">You send</span>
            <span className="ofield-row">
              <b>{account.currency}</b>
              <input inputMode="decimal" placeholder="0.00" value={shown('SEND')} aria-label={`You send, in ${account.currency}`}
                onChange={(e) => edit('SEND', e.target.value)} />
              <Flag code={account.country} />
            </span>
          </label>
          {offer && !quote.isFetching && (
            <div className="quote-lines" aria-live="polite">
              <p>Fees Deducted: <Amount m={offer.totalFeesInSourceCurrency} /></p>
              <p>Exchange Rate (after fees): {offer.send.currency} 1 = {offer.receive.currency} {offer.effectiveRate}</p>
              <p className={left <= 60 ? 'warn' : ''}>{left > 0 ? `(Valid until ${fmtUntil(offer.expiresAt)})` : 'This rate has expired'}</p>
            </div>
          )}
          {quote.isFetching && <p className="quote-lines muted">Getting rates from NexusPay…</p>}
          <label className="ofield">
            <span className="ofield-label">They receive</span>
            <span className="ofield-row">
              <b>{country.currency}</b>
              <input inputMode="decimal" placeholder="0.00" value={shown('RECEIVE')} aria-label={`They receive, in ${country.currency}`}
                onChange={(e) => edit('RECEIVE', e.target.value)} />
              <Flag code={country.code} />
            </span>
          </label>
          {text.trim() !== '' && !AMOUNT.test(text.trim()) && <p className="error">Enter an amount with at most two decimals.</p>}
          {overLimit && <p className="error">That's above the {country.name} limit of <Amount m={{ amount: country.maxAmount!, currency: country.currency }} />.</p>}
          {req && <ErrorNote error={quote.error} onRetry={() => void quote.refetch()} />}
          {offer && quote.data && (
            <details className="offers">
              <summary>{quote.data.offers.length} providers quoted: we picked the best rate</summary>
              <table>
                <thead><tr><th>Provider</th><th>Rate</th><th>Spread</th><th>They receive</th></tr></thead>
                <tbody>
                  {quote.data.offers.map((o) => (
                    <tr key={o.quoteId} className={o.quoteId === offer.quoteId ? 'best' : ''}>
                      <td>{o.fxpName}{o.quoteId === offer.quoteId ? ' ✓' : ''}</td>
                      <td>{o.rate}</td>
                      <td>{o.spreadBps !== undefined ? `${o.spreadBps} bps` : '–'}</td>
                      <td><Amount m={o.receive} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="muted">
                Fees: ours <Amount m={offer.sourcePspFee} />, recipient's bank <Amount m={offer.destinationPspFee} />.
                {quote.data.referenceRate && <> Spread against the mid-market rate {quote.data.referenceRate}.</>}
              </p>
            </details>
          )}
        </>
      )}
      <div className="actions">
        {offer && left <= 0
          ? <button className="primary" onClick={() => void quote.refetch()}>Get a new rate</button>
          : (
            <button className="primary" disabled={!offer || !!overLimit || quote.isFetching} onClick={() => {
              update({ amount: req, offer, offers: quote.data!.offers, referenceRate: quote.data!.referenceRate })
              nav('/send/recipient')
            }}>Continue</button>
          )}
      </div>
      <Behind>
        Your bank reads each destination's reference data from NexusPay: currencies, payment limits, accepted address types
        and mandatory fields. Either amount can be used to request quotes; changing it refreshes the rate and fees. NexusPay
        returns quotes only from FX providers your bank already has a relationship with; your bank picks one and must show the
        fees, the rate after fees and exactly what arrives.
      </Behind>
    </Screen>
  )
}
