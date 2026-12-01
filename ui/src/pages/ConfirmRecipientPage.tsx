import { useQuery } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router'
import { api } from '../api/client'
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
  if (!country || !draft.recipient || !draft.addressType) return <Navigate to="/send/recipient" replace />
  const values = draft.values ?? {}
  const shown = draft.addressType.inputs.filter((i) => i.type !== 'hidden' && values[i.name])

  return (
    <Screen title="Confirm recipient" sub="Is this the recipient you're expecting?">
      <div className="payee">
        <strong className="name">{draft.recipient.displayName}</strong>
        {shown.map((i) => <small key={i.name}>{draft.addressType!.label}{shown.length > 1 ? ` (${i.label})` : ''}: {values[i.name]}</small>)}
        {draft.recipient.bankName && <small>{draft.recipient.bankName}</small>}
      </div>
      <div className="actions stack">
        <button className="primary" disabled={!reqs} onClick={() => nav(reqs && reqs.length > 0 ? '/send/details' : '/send/review')}>
          Yes, continue payment
        </button>
        <button className="link" onClick={() => { update({ recipient: undefined }); nav('/send/recipient') }}>No - cancel this payment</button>
      </div>
      <Behind>
        Showing the name is a mandatory fraud control: only continue if you recognise it, because money sent to the wrong person
        may not come back. The name is masked by the recipient's side; your bank never changes it.
      </Behind>
    </Screen>
  )
}
