import { useQuery } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router'
import { api } from '../api/client'
import { Flag } from '../components/Flag'
import { Behind, ErrorNote, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

// 04 Choose an address type. Built dynamically from the destination's address types (mobile
// number, national ID, company number, account with BIC, IBAN where accepted).
export default function AddressTypePage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const country = draft.country
  const { data, isPending, error } = useQuery({
    queryKey: ['address-types', country?.code],
    queryFn: () => api.addressTypes(country!.code),
    enabled: !!country,
  })
  if (!country || !draft.offer) return <Navigate to="/send/quote" replace />

  return (
    <Screen step={3} title={`How do you want to pay them in ${country.name}?`}>
      <p className="route"><Flag code={country.code} /> {country.name}</p>
      {isPending && <p className="muted">Loading the options for {country.name}…</p>}
      <ErrorNote error={error} />
      <ul className="choices">
        {data?.map((t) => (
          <li key={t.id}>
            <button
              className={draft.addressType?.id === t.id ? 'choice selected' : 'choice'}
              onClick={() => { update({ addressType: t, values: undefined, recipient: undefined }); nav('/send/recipient/details') }}
            >
              <span><strong>{t.label}</strong></span>
            </button>
          </li>
        ))}
      </ul>
      <div className="actions"><button className="secondary" onClick={() => nav('/send/quote')}>Back</button></div>
      <Behind>Your bank gets these address types and their input formats from the NexusPay address types API.</Behind>
    </Screen>
  )
}
