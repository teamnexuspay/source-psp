import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { api } from '../api/client'
import { Behind, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

// Steps 10–11: data the destination requires that the lookup doesn't give (for example the
// purpose of the payment), from the country's required message elements. The Recipient is then
// sanctions-screened by the PSP.
export default function DetailsPage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const country = draft.country
  const { data: reqs } = useQuery({ queryKey: ['requirements', country?.code], queryFn: () => api.requirements(country!.code), enabled: !!country })
  const [values, setValues] = useState<Record<string, string>>(() => draft.details ?? {})
  if (!country || !draft.recipient) return <Navigate to="/send/recipient/confirm" replace />
  const missing = (reqs ?? []).filter((r) => r.required && !(values[r.name] ?? '').trim())

  return (
    <Screen title="A few more details" sub={`${country.name} asks for these with every payment.`}>
      {reqs?.map((r) => (
        <label key={r.name} className="field">
          <span>{r.label}{r.required ? '' : ' (optional)'}</span>
          {r.type === 'select'
            ? (
              <select value={values[r.name] ?? ''} onChange={(e) => setValues({ ...values, [r.name]: e.target.value })}>
                <option value="">Choose…</option>
                {r.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            )
            : <input value={values[r.name] ?? ''} onChange={(e) => setValues({ ...values, [r.name]: e.target.value })} />}
        </label>
      ))}
      <div className="actions stack">
        <button className="primary" disabled={missing.length > 0} onClick={() => { update({ details: values }); nav('/send/review') }}>Continue</button>
        <button className="link" onClick={() => nav('/send/recipient/confirm')}>Back</button>
      </div>
      <Behind>These fields go into the pacs.008; NexusPay's Countries API says which ones {country.name} requires.</Behind>
    </Screen>
  )
}
