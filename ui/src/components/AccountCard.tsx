import type { Account } from '../api/types'
import { Flag } from './Flag'
import { Amount } from './ui'

// "From": the Sender's own account. It fixes the source country and currency.
export function AccountCard({ account, onChange }: { account: Account; onChange?: () => void }) {
  return (
    <div className="account">
      <Flag code={account.country} />
      <div>
        <small>From</small>
        <strong>{account.name}</strong>
        <small>{account.maskedNumber} · {account.countryName} · available <Amount m={account.available} /></small>
      </div>
      {onChange && <button className="link" onClick={onChange}>Change</button>}
    </div>
  )
}
