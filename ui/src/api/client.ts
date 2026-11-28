import type {
  Account, AddressType, Country, LookupRequest, LookupResponse, Payment, PaymentRequest, QuoteRequest, QuoteResponse, Requirement,
} from './types'
import { ApiError } from './types'
import { mockApi } from './mock'

// Calls the Source PSP service (Vite proxies /api to it on :8081). With VITE_MOCK=1
// (`npm run dev:mock`) the same calls are answered in the browser by api/mock.ts, so the screens
// work before the service does.

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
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
  accounts: () => call('GET', '/api/accounts'),
  countries: () => call('GET', '/api/countries'),
  addressTypes: (c) => call('GET', `/api/countries/${encodeURIComponent(c)}/address-types`),
  requirements: (c) => call('GET', `/api/countries/${encodeURIComponent(c)}/requirements`),
  quotes: (r) => call('POST', '/api/quotes', r),
  lookup: (r) => call('POST', '/api/recipients/lookup', r),
  pay: (r) => call('POST', '/api/payments', r),
  payment: (u) => call('GET', `/api/payments/${encodeURIComponent(u)}`),
}

export const api: Api = import.meta.env.VITE_MOCK === '1' ? mockApi : httpApi
