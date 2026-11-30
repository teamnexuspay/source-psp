import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api/client'
import type { Account, Country } from '../api/types'
import { AccountCard } from '../components/AccountCard'
import { Dropdown } from '../components/Dropdown'
import { Flag } from '../components/Flag'
import { Amount, Behind, ErrorNote, Screen } from '../components/ui'
import { useDraft } from '../state/draft'

// 01 Choose the country. The source side comes from the Sender's account (its country and
// currency): with one account it is used straight away, with several the Sender picks one from
// "From". Destinations come from NexusPay's Countries API (through the Source IPS), without the
// chosen account's own country, so the "To" list changes with the account.
export default function CountryPage() {
  const { draft, update } = useDraft()
  const nav = useNavigate()
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => api.accounts() })
  const countries = useQuery({ queryKey: ['countries'], queryFn: () => api.countries() })
  const list = accounts.data ?? []
  const account = draft.account && list.find((a) => a.id === draft.account!.id)
  const destinations = (countries.data ?? []).filter((c) => c.code !== account?.country)
  const country = draft.country && destinations.find((c) => c.code === draft.country!.code)

  useEffect(() => {
    if (list.length === 1 && draft.account?.id !== list[0].id) update({ account: list[0] })
    else if (account && account !== draft.account) update({ account }) // refresh the balance
  }, [accounts.data])

  // Everything after the country depends on the account's currency, so a new account starts the
  // payment again; the destination is kept unless it is now the account's own country.
  const later = { amount: undefined, offer: undefined, offers: undefined, addressType: undefined, values: undefined,
    recipient: undefined, details: undefined }
  const pickAccount = (a: Account) => {
    if (a.id === draft.account?.id) return
    update({ account: a, country: draft.country?.code === a.country ? undefined : draft.country, ...later })
  }
  const pickCountry = (c: Country) => { if (c.code !== draft.country?.code) update({ country: c, ...later }) }

  return (
    <Screen step={0} title="Where are you sending money?">
      <ErrorNote error={accounts.error ?? countries.error}
        onRetry={() => { void accounts.refetch(); void countries.refetch() }} />
      {(accounts.isFetching || countries.isFetching) && !(accounts.data && countries.data) && <p className="muted">Loading…</p>}
      {list.length === 1 && account && <AccountCard account={account} />}
      {list.length > 1 && (
        <Dropdown label="From" items={list} value={account} keyOf={(a) => a.id} onChange={pickAccount}
          placeholder="Choose the account to pay from"
          render={(a) => (
            <span className="opt"><Flag code={a.country} />
              <span><strong>{a.name}</strong>
                <small>{a.maskedNumber} · {a.countryName} · {a.currency} · available <Amount m={a.available} /></small></span>
            </span>
          )} />
      )}
      <div className="country-destination">
        {account && countries.data && (
          <Dropdown label="To" items={destinations} value={country} keyOf={(c) => c.code} onChange={pickCountry}
            placeholder="Choose the destination country"
            render={(c) => (
              <span className="opt"><Flag code={c.code} />
                <span><strong>{c.name}</strong>
                  <small>{c.currencyName ?? c.currency} ({c.currency}){c.highPriority ? ' · arrives in seconds' : ''}</small></span>
              </span>
            )} />
        )}
        {account && country && (
          <p className="route"><Flag code={account.country} /> {account.currency} → <Flag code={country.code} /> {country.currency}</p>
        )}
        <div className="actions">
          <button disabled={!account || !country} onClick={() => nav('/send/amount')}>Continue</button>
        </div>
      </div>
      <Behind>
        There is no NexusPay app: you use your own bank's app, and the payment starts from the account you pick, in its country and
        currency. Your bank reads each destination's reference data from NexusPay: currencies, payment limits, accepted address
        types and mandatory fields. A country is not offered as a destination from an account in that same country.
      </Behind>
    </Screen>
  )
}
