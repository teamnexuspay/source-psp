// The Source PSP service's REST API for this app. The service gets the data from NexusPay through
// the Source IPS (spec 11.7–11.8) and never exposes Nexus identifiers the Sender doesn't need.
// Amounts are decimal strings in the currency's minor units (e.g. "98.50").

export type Money = { amount: string; currency: string }

/** GET /api/accounts: the Sender's own accounts (they are signed in to their PSP's app). The
 * account fixes the source side: its country and currency are where the payment starts. */
export type Account = {
  id: string
  name: string
  maskedNumber: string // e.g. DE89 •••• 3000
  country: string // ISO 3166 alpha-2 of the account (the source country)
  countryName: string
  currency: string
  available: Money
}

/** GET /api/countries: destinations reachable through NexusPay (Countries API). */
export type Country = {
  code: string // ISO 3166 alpha-2
  name: string
  currency: string
  currencyName?: string
  maxAmount?: string // the lower of the two IPS caps, in the destination currency
  highPriority: boolean // can take time-critical (HIGH) payments
}

/** GET /api/countries/{code}/address-types: built from the Address types and inputs API. */
export type AddressType = {
  id: string
  code: string // MBNO, NIDN, CINC, ACCT, IBAN …
  label: string
  inputs: AddressInput[]
}

export type AddressInput = {
  name: string // field key sent back in the lookup
  label: string
  type: 'text' | 'tel' | 'email' | 'hidden'
  pattern?: string // the regex the destination requires
  placeholder?: string
  value?: string // hidden inputs carry a fixed value
  required: boolean
}

/** GET /api/countries/{code}/requirements: data the destination requires that a lookup doesn't give. */
export type Requirement = {
  name: string // e.g. creditorTown, purpose
  label: string
  type: 'text' | 'select'
  options?: { value: string; label: string }[]
  required: boolean
}

/** POST /api/quotes body. */
export type QuoteRequest = {
  accountId: string // the source account: sets the source country and currency
  destinationCountry: string
  amountType: 'SEND' | 'RECEIVE' // the amount to send, or the exact amount to arrive
  amount: string
}

/** One FXP's offer, as the PSP shows it (spec: fees, effective rate and the exact credit). */
export type Offer = {
  quoteId: string
  fxpName: string
  rate: string // EUR 1 = SGD x (FXP rate, 8 decimals)
  spreadBps?: number // vs the PSP's reference mid rate, when it has one
  send: Money // what the Sender pays in total
  sourcePspFee: Money
  destinationPspFee: Money // charged by the Recipient's PSP, in its currency
  totalFeesInSourceCurrency: Money
  effectiveRate: string // receive ÷ send, after all fees
  receive: Money // exactly what arrives
  expiresAt: string // ISO timestamp; quotes live 600 s
}

/** POST /api/quotes answer: the PSP picks the tightest spread (highest rate) for the Sender. */
export type QuoteResponse = {
  chosen: Offer
  offers: Offer[] // all offers, best first, for transparency
  referenceRate?: string
}

/** POST /api/recipients/lookup body (acmt.023 behind it). */
export type LookupRequest = {
  destinationCountry: string
  addressTypeId: string
  values: Record<string, string>
}

/** POST /api/recipients/lookup answer (from the acmt.024). */
export type LookupResponse =
  | { lookupId: string; status: 'VERIFIED'; displayName: string; bankName?: string }
  | { lookupId: string; status: 'FAILED'; reasonCode: string; reasonText: string }

/** POST /api/payments body: sent only after the Sender reviewed and authenticated. */
export type PaymentRequest = {
  accountId: string
  quoteId: string
  lookupId: string
  details: Record<string, string> // answers to the destination's requirements
  reference?: string // free text for the Recipient
  timeCritical: boolean // HIGH priority (60 s) or NORM
  otp: string // the Sender's one-time code (MFA)
}

export type PaymentStatus = 'SUBMITTED' | 'PENDING' | 'ACCC' | 'RJCT' | 'BLCK'

/** GET /api/payments/{uetr}: the payment as the Sender sees it (from the pacs.002). */
export type Payment = {
  uetr: string
  accountId: string
  status: PaymentStatus
  displayName: string
  send: Money
  receive: Money
  submittedAt: string
  completedAt?: string
  reasonCode?: string
  reasonText?: string
  refunded?: boolean
}

/** How a session is served: MOCK (test/test, sample data, nothing sent), DEMO (demo/demo, real calls marked
 * X-Demo-Mode) or LIVE. */
export type Mode = 'MOCK' | 'DEMO' | 'LIVE'

/** GET /api/me */
export type Me = { signedIn: boolean; mode: Mode | null; demo: boolean; testMode: boolean }

/** POST /api/session */
export type Session = { user: string; mode: Mode }

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}
