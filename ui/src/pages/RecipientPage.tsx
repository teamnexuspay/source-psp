import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { api } from '../api/client'
import type { AddressType } from '../api/types'
import { Behind, ErrorNote, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

// Screens 04–05 of the overview's user journey, on one screen as in the mock app: 04 choose how
// the recipient is addressed (built from the destination's address types: mobile number, national
// ID, company number, virtual payment address, account with BIC), 05 enter the proxy or account
// and "Check recipient details": an acmt.023 goes to the destination's proxy directory and the
// acmt.024 answers with a masked display name.
export default function RecipientPage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const country = draft.country
  const types = useQuery({ queryKey: ['address-types', country?.code], queryFn: () => api.addressTypes(country!.code), enabled: !!country })
  const [picked, setPicked] = useState<AddressType | undefined>(draft.addressType)
  const [values, setValues] = useState<Record<string, string>>(() => draft.values ?? {})
  const t = picked && types.data?.find((x) => x.id === picked.id)

  const withHidden = () => {
    const v: Record<string, string> = {}
    for (const i of t!.inputs) v[i.name] = i.type === 'hidden' ? i.value ?? '' : (values[i.name] ?? '').trim()
    return v
  }
  const check = useMutation({
    mutationFn: () => api.lookup({ destinationCountry: country!.code, addressTypeId: t!.id, values: withHidden() }),
    onSuccess: (r) => {
      if (r.status === 'VERIFIED') {
        update({ addressType: t, values: withHidden(), recipient: r })
        nav('/send/recipient/confirm')
      }
    },
  })
  if (!country || !draft.offer) return <Navigate to="/send/country" replace />

  const visible = t ? t.inputs.filter((i) => i.type !== 'hidden') : []
  const problems = visible.filter((i) => {
    const v = (values[i.name] ?? '').trim()
    if (!v) return i.required
    return i.pattern ? !new RegExp(i.pattern).test(v) : false
  })
  const failed = check.data?.status === 'FAILED' ? check.data : undefined
  const choose = (x: AddressType) => { setPicked(x); setValues({}); check.reset() }

  return (
    <Screen title={`Payment to ${country.name}`}>
      <form onSubmit={(e) => { e.preventDefault(); if (t && problems.length === 0) check.mutate() }}>
        <fieldset className="radios">
          <legend>What details did the recipient give you?</legend>
          {types.isPending && <p className="muted">Loading the options for {country.name}…</p>}
          <ErrorNote error={types.error} onRetry={() => void types.refetch()} />
          {types.data?.filter((x) => !t || x.id === t.id).map((x) => (
            <label key={x.id} className="radio">
              <input type="radio" name="address-type" checked={t?.id === x.id} onChange={() => choose(x)} />
              <span>
                <strong>{x.label}</strong>
                <small>{describe(x)}</small>
              </span>
            </label>
          ))}
          {t && (
            <button type="button" className="link" onClick={() => { setPicked(undefined); setValues({}); check.reset() }}>
              Use a different detail
            </button>
          )}
        </fieldset>
        {t && visible.map((i) => {
          const v = values[i.name] ?? ''
          const bad = v !== '' && problems.includes(i)
          return (
            <label key={i.name} className="field">
              {visible.length > 1 && <span>{i.label}</span>}
              <input
                type={i.type} value={v} placeholder={i.placeholder} required={i.required} aria-invalid={bad} aria-label={i.label}
                onChange={(e) => setValues({ ...values, [i.name]: e.target.value })}
              />
              {bad && <small className="error">That doesn't look right{i.placeholder ? `: for example ${i.placeholder}` : ''}.</small>}
            </label>
          )
        })}
        {t && <p className="hint">We'll check this is valid and linked to an account.</p>}
        {failed && <p className="error" role="alert">{failed.reasonText} ({failed.reasonCode}). Check the details and try again.</p>}
        <ErrorNote error={check.error} />
        <div className="actions">
          <button type="submit" className="primary" disabled={!t || problems.length > 0 || check.isPending}>
            {check.isPending ? 'Checking…' : 'Check recipient details'}
          </button>
          <button type="button" className="link" onClick={() => nav('/send/country')}>Back</button>
        </div>
      </form>
      <Behind>
        Your bank gets {country.name}'s address types and their input formats from the NexusPay APIs. An ISO 20022 acmt.023
        goes to the proxy directory in {country.name}; it returns the account, the full name (seen only by your bank, for
        screening) and a display name. Lookups are rate-limited so names can't be harvested.
      </Behind>
    </Screen>
  )
}

// The small line under each option, as in the mock app ("Any mobile number", "BIC & local account number").
function describe(x: AddressType) {
  const shown = x.inputs.filter((i) => i.type !== 'hidden').map((i) => i.label)
  return x.code === 'ACCT' ? shown.join(' & ') : shown[0] ?? ''
}
