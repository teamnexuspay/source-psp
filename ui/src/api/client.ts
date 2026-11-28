// Thin fetch wrapper for the Source PSP service. Run `npm run gen:api` with the service up to
// generate src/api/schema.d.ts from its OpenAPI file, then type these calls from it.

export type MessageProfile = {
  message: string
  direction: 'INBOUND' | 'OUTBOUND'
  xsd: string
  description: string
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return (await res.json()) as T
}

export const getNexusMessages = () => get<MessageProfile[]>('/api/nexus/messages')
