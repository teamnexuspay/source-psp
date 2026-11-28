import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Flag } from '../components/Flag'
import { Amount, Behind, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

// 02 Enter an amount: EITHER what to send (EUR) OR exactly what should arrive (destination currency).
export default function AmountPage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const [type, setType] = useState<'SEND' | 'RECEIVE'>(draft.amount?.amountType ?? 'SEND')
  const [value, setValue] = useState(draft.amount?.amount ?? '100.00')
  if (!draft.country || !draft.account) return <Navigate to="/send/country" replace />
  const src = draft.account.currency
  const ccy = type === 'SEND' ? src : draft.country.currency
  const valid = /^[0-9]+(\.[0-9]{1,2})?$/.test(value) && Number(value) > 0

  return (
    <Screen step={1} title={`How much to ${draft.country.name}?`}>
      <p className="route"><Flag code={draft.account.country} /> {draft.account.currency} → <Flag code={draft.country.code} /> {draft.country.currency}</p>
      <div className="toggle" role="radiogroup" aria-label="Amount type">
        <button role="radio" aria-checked={type === 'SEND'} className={type === 'SEND' ? 'on' : ''} onClick={() => setType('SEND')}>
          I send ({src})
        </button>
        <button role="radio" aria-checked={type === 'RECEIVE'} className={type === 'RECEIVE' ? 'on' : ''} onClick={() => setType('RECEIVE')}>
          They receive ({draft.country.currency})
        </button>
      </div>
      <label className="field big">
        <span>{type === 'SEND' ? 'Amount you send' : 'Exact amount they receive'}</span>
        <div className="money-input">
          <b>{ccy}</b>
          <input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value.trim())} aria-invalid={!valid} />
        </div>
      </label>
      {draft.country.maxAmount && <p className="muted">Limit for {draft.country.name}: <Amount m={{ amount: draft.country.maxAmount, currency: draft.country.currency }} /></p>}
      <div className="actions">
        <button className="secondary" onClick={() => nav('/send/country')}>Back</button>
        <button disabled={!valid} onClick={() => {
          update({ amount: { accountId: draft.account!.id, destinationCountry: draft.country!.code, amountType: type, amount: Number(value).toFixed(2) }, offer: undefined })
          nav('/send/quote')
        }}>See fees and rate</button>
      </div>
      <Behind>
        Either amount can be used to request quotes. Changing it refreshes the rate and fees, because larger payments can get
        better rates.
      </Behind>
    </Screen>
  )
}
