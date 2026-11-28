import { useQuery } from '@tanstack/react-query'
import { getNexusMessages } from '../api/client'

// Step 1: country, amount, recipient proxy or account; proxy lookup (acmt.023) and quotes.
// For now it proves the UI talks to the service: it lists the Nexus messages the service knows.
export default function SetupPage() {
  const { data, isPending, error } = useQuery({ queryKey: ['nexus-messages'], queryFn: getNexusMessages })

  return (
    <section>
      <h2>Setup</h2>
      <p>Choose country and amount, enter the recipient's phone number or account, then pick a quote.</p>
      <h3>Service check</h3>
      {isPending && <p>Connecting to the Source PSP service…</p>}
      {error && <p className="error">Service not reachable: {String(error)}</p>}
      {data && <p>Connected: the service validates {data.length} Nexus message profiles.</p>}
    </section>
  )
}
