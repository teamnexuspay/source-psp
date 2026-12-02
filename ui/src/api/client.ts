import type {
  Account, AddressType, Me, Country, Session, LookupRequest, LookupResponse, Payment, PaymentRequest, QuoteRequest, QuoteResponse, Requirement,
} from './types'
import { ApiError } from './types'
import { mockApi } from './mock'

// Calls the Source PSP service (Vite proxies /api to it on :8081). With VITE_MOCK=1
// (`npm run dev:mock`) the same calls are answered in the browser by api/mock.ts, so the screens
// work before the service does.

// A request that gets no answer in this time fails, so a screen shows an error and a Retry button
// instead of "Loading…" for as long as the load balancer keeps the connection open (60 s or more).
const TIMEOUT_MS = 15_000

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (e) {
    const timedOut = e instanceof DOMException && e.name === 'TimeoutError'
    throw new ApiError(0, timedOut
      ? 'The service did not answer in time. Please try again in a moment.'
      : 'Could not reach the service. Check your connection and try again.')
  }
  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw new ApiError(res.status, 'The service is not available right now. Please try again in a moment.')
  }
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`
    let code: string | undefined
    try {
      const e = (await res.json()) as { description?: string; reasonCode?: string }
      msg = e.description ?? msg
      code = e.reasonCode
    } catch { /* not JSON */ }
    throw new ApiError(res.status, msg, code)
  }
  return (await res.json()) as T
}

export type Api = {
  me(): Promise<Me>
  accounts(): Promise<Account[]>
  countries(): Promise<Country[]>
  addressTypes(country: string): Promise<AddressType[]>
  requirements(country: string): Promise<Requirement[]>
  quotes(req: QuoteRequest): Promise<QuoteResponse>
  lookup(req: LookupRequest): Promise<LookupResponse>
  pay(req: PaymentRequest): Promise<Payment>
  payment(uetr: string): Promise<Payment>
}

const httpApi: Api = {
  me: () => call('GET', '/api/me'),
  accounts: () => call('GET', '/api/accounts'),
  countries: () => call('GET', '/api/countries'),
  addressTypes: (c) => call('GET', `/api/countries/${encodeURIComponent(c)}/address-types`),
  requirements: (c) => call('GET', `/api/countries/${encodeURIComponent(c)}/requirements`),
  quotes: (r) => call('POST', '/api/quotes', r),
  lookup: (r) => call('POST', '/api/recipients/lookup', r),
  pay: (r) => call('POST', '/api/payments', r),
  payment: (u) => call('GET', `/api/payments/${encodeURIComponent(u)}`),
}

/** Signs in on the service: the session cookie decides the mode of every later call. */
export function signIn(username: string, password: string): Promise<Session> {
  return call('POST', '/api/session', { username, password })
}

export async function signOut(): Promise<void> {
  try {
    await fetch('/api/session', { method: 'DELETE' })
  } catch { /* already gone */ }
}

/** The service's session, if there is one (e.g. after a reload). */
export async function currentSession(): Promise<Me | null> {
  try {
    const me = await httpApi.me()
    return me.signedIn ? me : null
  } catch {
    return null
  }
}

export const mockBuild = import.meta.env.VITE_MOCK === '1'
export let isMock = mockBuild

export function setMockMode(enabled: boolean) {
  isMock = enabled
}

function activeApi(): Api {
  return isMock ? mockApi : httpApi
}

export const api: Api = {
  me: () => activeApi().me(),
  accounts: () => activeApi().accounts(),
  countries: () => activeApi().countries(),
  addressTypes: (country) => activeApi().addressTypes(country),
  requirements: (country) => activeApi().requirements(country),
  quotes: (request) => activeApi().quotes(request),
  lookup: (request) => activeApi().lookup(request),
  pay: (request) => activeApi().pay(request),
  payment: (uetr) => activeApi().payment(uetr),
}
