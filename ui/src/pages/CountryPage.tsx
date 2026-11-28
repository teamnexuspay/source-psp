import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api/client'
import type { Account } from '../api/types'
import { AccountCard } from '../components/AccountCard'
import { Flag } from '../components/Flag'
import { Behind, ErrorNote, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

// 01 Choose the country. The source side comes from the Sender's account (its country and
// currency), shown at the top; with one account it is used straight away. Destinations come from
// NexusPay's Countries API (through the Source IPS), without the account's own country.
export default function CountryPage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => api.accounts() })
  const countries = useQuery({ queryKey: ['countries'], queryFn: () => api.countries() })
  const [choosing, setChoosing] = useState(false)
  const list = accounts.data ?? []
  const account = draft.account && list.find((a) => a.id === draft.account!.id)

  useEffect(() => {
    if (list.length === 1 && draft.account?.id !== list[0].id) update({ account: list[0] })
    else if (account && account !== draft.account) update({ account }) // refresh the balance
  }, [accounts.data])

  const pick = (a: Account) => { update({ account: a, country: undefined, amount: undefined, offer: undefined }); setChoosing(false) }
  const destinations = (countries.data ?? []).filter((c) => c.code !== account?.country)

  return (
    <Screen step={0} title="Where are you sending money?">
      <ErrorNote error={accounts.error ?? countries.error} />
      {(accounts.isPending || countries.isPending) && <p className="muted">Loading…</p>}
      {account && !choosing && <AccountCard account={account} onChange={list.length > 1 ? () => setChoosing(true) : undefined} />}
      {(choosing || (!account && list.length > 1)) && (
        <>
          <p className="muted">Which account do you want to pay from?</p>
          <ul className="choices">
            {list.map((a) => (
              <li key={a.id}><button className="choice" onClick={() => pick(a)}><Flag code={a.country} />
                <span><strong>{a.name}</strong><small>{a.maskedNumber} · {a.currency}</small></span></button></li>
            ))}
          </ul>
        </>
      )}
      {account && !choosing && (
        <>
          <h3 className="list-title">To</h3>
          <ul className="choices">
            {destinations.map((c) => (
              <li key={c.code}>
                <button
                  className={draft.country?.code === c.code ? 'choice selected' : 'choice'}
                  onClick={() => {
                    update({ country: c, amount: undefined, offer: undefined, offers: undefined, addressType: undefined,
                      values: undefined, recipient: undefined, details: undefined })
                    nav('/send/amount')
                  }}
                >
                  <Flag code={c.code} />
                  <span>
                    <strong>{c.name}</strong>
                    <small>{c.currencyName ?? c.currency} ({c.currency}){c.highPriority ? ' · arrives in seconds' : ''}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <Behind>
        There is no NexusPay app: you use your own bank's app, and the payment starts from your account there, in its country and
        currency. Your bank reads each destination's reference data from NexusPay: currencies, payment limits, accepted address
        types and mandatory fields.
      </Behind>
    </Screen>
  )
}
