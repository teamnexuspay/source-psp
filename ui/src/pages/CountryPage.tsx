import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { api } from '../api/client'
import { Behind, ErrorNote, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

// 01 Choose the country. The list comes from NexusPay's Countries API (through the Source IPS),
// so only reachable destinations appear.
export default function CountryPage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const { data, isPending, error } = useQuery({ queryKey: ['countries'], queryFn: () => api.countries() })

  return (
    <Screen step={0} title="Where are you sending money?">
      {isPending && <p className="muted">Loading destinations…</p>}
      <ErrorNote error={error} />
      <ul className="choices">
        {data?.map((c) => (
          <li key={c.code}>
            <button
              className={draft.country?.code === c.code ? 'choice selected' : 'choice'}
              onClick={() => {
                update({ country: c, amount: undefined, offer: undefined, offers: undefined, addressType: undefined,
                  values: undefined, recipient: undefined, details: undefined })
                nav('/send/amount')
              }}
            >
              <span className="flag" aria-hidden>{flag(c.code)}</span>
              <span>
                <strong>{c.name}</strong>
                <small>{c.currencyName ?? c.currency} ({c.currency}){c.highPriority ? ' · arrives in seconds' : ''}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Behind>
        There is no NexusPay app: you use your own bank's app. Your bank reads the destination's reference data from NexusPay:
        currencies, payment limits, accepted address types and mandatory fields.
      </Behind>
    </Screen>
  )
}

function flag(cc: string) {
  return String.fromCodePoint(...[...cc.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65))
}
