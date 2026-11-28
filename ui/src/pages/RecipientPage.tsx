import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { api } from '../api/client'
import { Behind, ErrorNote, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

// 05 Enter the proxy or account, then "Check recipient details": an acmt.023 goes to the
// destination's proxy directory (or the Recipient's PSP) and the acmt.024 answers.
export default function RecipientPage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const t = draft.addressType
  const [values, setValues] = useState<Record<string, string>>(() => draft.values ?? {})
  const check = useMutation({
    mutationFn: () => api.lookup({ destinationCountry: draft.country!.code, addressTypeId: t!.id, values: withHidden() }),
    onSuccess: (r) => {
      if (r.status === 'VERIFIED') {
        update({ values: withHidden(), recipient: r })
        nav('/send/recipient/confirm')
      }
    },
  })
  if (!draft.country || !t) return <Navigate to="/send/recipient" replace />

  function withHidden() {
    const v: Record<string, string> = {}
    for (const i of t!.inputs) v[i.name] = i.type === 'hidden' ? i.value ?? '' : (values[i.name] ?? '').trim()
    return v
  }
  const visible = t.inputs.filter((i) => i.type !== 'hidden')
  const problems = visible.filter((i) => {
    const v = (values[i.name] ?? '').trim()
    if (!v) return i.required
    return i.pattern ? !new RegExp(i.pattern).test(v) : false
  })
  const failed = check.data?.status === 'FAILED' ? check.data : undefined

  return (
    <Screen step={3} title={t.label}>
      <form onSubmit={(e) => { e.preventDefault(); if (problems.length === 0) check.mutate() }}>
        {visible.map((i) => {
          const v = values[i.name] ?? ''
          const bad = v !== '' && problems.includes(i)
          return (
            <label key={i.name} className="field">
              <span>{i.label}</span>
              <input
                type={i.type} value={v} placeholder={i.placeholder} required={i.required} aria-invalid={bad}
                onChange={(e) => setValues({ ...values, [i.name]: e.target.value })}
              />
              {bad && <small className="error">That doesn't look right{i.placeholder ? `: for example ${i.placeholder}` : ''}.</small>}
            </label>
          )
        })}
        {failed && <p className="error" role="alert">{failed.reasonText} ({failed.reasonCode}). Check the details and try again.</p>}
        <ErrorNote error={check.error} />
        <div className="actions">
          <button type="button" className="secondary" onClick={() => nav('/send/recipient')}>Back</button>
          <button type="submit" disabled={problems.length > 0 || check.isPending}>
            {check.isPending ? 'Checking…' : 'Check recipient details'}
          </button>
        </div>
      </form>
      <Behind>
        An ISO 20022 acmt.023 goes to the proxy directory in {draft.country.name}. It returns the account, the full name (seen
        only by your bank, for screening) and a display name. NexusPay checks the Recipient's bank is onboarded. Lookups are
        rate-limited so names can't be harvested.
      </Behind>
    </Screen>
  )
}
