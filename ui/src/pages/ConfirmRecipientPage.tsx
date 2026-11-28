import { useQuery } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router'
import { api } from '../api/client'
import { Flag } from '../components/Flag'
import { Behind, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

// 06 Confirm the recipient. The name is masked as the destination's data protection rules and the
// Recipient's agreement with their PSP require. Showing it is a mandatory fraud control: the
// Sender confirms, or cancels if they don't recognise it.
export default function ConfirmRecipientPage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const country = draft.country
  const { data: reqs } = useQuery({ queryKey: ['requirements', country?.code], queryFn: () => api.requirements(country!.code), enabled: !!country })
  if (!country || !draft.recipient) return <Navigate to="/send/recipient/details" replace />
  const shown = Object.entries(draft.values ?? {}).filter(([k]) => k !== 'addressTypeCode').map(([, v]) => v).join(' · ')

  return (
    <Screen step={4} title="Is this who you want to pay?">
      <div className="payee">
        <div className="avatar" aria-hidden>{draft.recipient.displayName.charAt(0)}</div>
        <div>
          <strong className="name">{draft.recipient.displayName}</strong>
          <small><Flag code={country.code} /> {shown}{draft.recipient.bankName ? ` · ${draft.recipient.bankName}` : ''}</small>
        </div>
      </div>
      <p className="muted">Only continue if you recognise this name. If you don't, cancel: money sent to the wrong person may not come back.</p>
      <div className="actions">
        <button className="secondary" onClick={() => { update({ recipient: undefined }); nav('/send/recipient/details') }}>No, cancel</button>
        <button disabled={!reqs} onClick={() => nav(reqs && reqs.length > 0 ? '/send/details' : '/send/review')}>Yes, that's them</button>
      </div>
      <Behind>The name is masked by the Recipient's side; your bank never changes it.</Behind>
    </Screen>
  )
}
