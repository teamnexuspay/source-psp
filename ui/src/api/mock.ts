import type {
  Account, AddressType, Country, LookupRequest, LookupResponse, Offer, Payment, PaymentRequest, QuoteRequest, QuoteResponse, Requirement,
} from './types'
import { ApiError } from './types'
import type { Api } from './client'

// An in-browser stand-in for the Source PSP service, for `npm run dev:mock` and demos. It follows
// the spec's worked example (EUR → SGD, Source PSP fee EUR 1.50, Destination PSP fee SGD 0.67), with
// a second account in Singapore (SGD) so the Sender can pay from either country, and
// three FXPs that each quote a random spread around a mid rate; the PSP takes the tightest.

const SOURCE_FEE = 150 // minor units, in the account's currency

const accounts: Account[] = [
  { id: 'acc-1', name: 'Everyday account', maskedNumber: 'DE89 •••• 3000', country: 'DE', countryName: 'Germany', currency: 'EUR',
    available: { amount: '2450.00', currency: 'EUR' } },
  { id: 'acc-2', name: 'SGD savings', maskedNumber: 'SG •••• 4521', country: 'SG', countryName: 'Singapore', currency: 'SGD',
    available: { amount: '3800.00', currency: 'SGD' } },
]
const FXPS = ['Atlas FX', 'Borealis Markets', 'Cobalt Currency']

const countries: Country[] = [
  { code: 'DE', name: 'Germany', currency: 'EUR', currencyName: 'Euro', maxAmount: '100000.00', highPriority: true },
  { code: 'IN', name: 'India', currency: 'INR', currencyName: 'Indian rupee', maxAmount: '500000.00', highPriority: true },
  { code: 'SG', name: 'Singapore', currency: 'SGD', currencyName: 'Singapore dollar', maxAmount: '200000.00', highPriority: true },
  { code: 'MY', name: 'Malaysia', currency: 'MYR', currencyName: 'Malaysian ringgit', maxAmount: '50000.00', highPriority: false },
  { code: 'PH', name: 'Philippines', currency: 'PHP', currencyName: 'Philippine peso', maxAmount: '50000.00', highPriority: true },
]
// Mid rates per 1 EUR; a pair's mid is the cross of the two (SGD → INR = 97.8520 / 1.3774).
const mids: Record<string, number> = { EUR: 1, SGD: 1.3774, MYR: 4.9213, PHP: 64.3010, INR: 97.8520 }
const destFee: Record<string, number> = { EUR: 50, SGD: 67, MYR: 150, PHP: 2500, INR: 5000 } // minor units

const addressTypes: Record<string, AddressType[]> = {
  SG: [
    { id: 'SGMBNO', code: 'MBNO', label: 'Mobile number', inputs: [
      { name: 'proxy', label: 'Mobile phone number, including the country code', type: 'tel', pattern: '^\\+65 ?[89][0-9]{3} ?[0-9]{4}$', placeholder: '+65 8123 4567', required: true },
      { name: 'addressTypeCode', label: '', type: 'hidden', value: 'MBNO', required: true }] },
    { id: 'SGNIDN', code: 'NIDN', label: 'NRIC / FIN', inputs: [
      { name: 'proxy', label: 'NRIC or FIN number', type: 'text', pattern: '^[STFGM][0-9]{7}[A-Z]$', placeholder: 'S1234567D', required: true },
      { name: 'addressTypeCode', label: '', type: 'hidden', value: 'NIDN', required: true }] },
    { id: 'SGCINC', code: 'CINC', label: 'Company number (UEN)', inputs: [
      { name: 'proxy', label: 'Unique Entity Number', type: 'text', pattern: '^[0-9]{8,9}[A-Z]$|^[TSR][0-9]{2}[A-Z]{2}[0-9]{4}[A-Z]$', placeholder: '201912345K', required: true },
      { name: 'addressTypeCode', label: '', type: 'hidden', value: 'CINC', required: true }] },
    { id: 'SGACCT', code: 'ACCT', label: 'Account number with bank', inputs: [
      { name: 'accountNumber', label: 'Account number', type: 'text', pattern: '^[0-9]{9,10}$', placeholder: '1234567890', required: true },
      { name: 'finInstId', label: 'Bank BIC', type: 'text', pattern: '^[A-Z0-9]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$', placeholder: 'DSTPSGSGXXX', required: true },
      { name: 'addressTypeCode', label: '', type: 'hidden', value: 'ACCT', required: true }] },
  ],
}
addressTypes.IN = [
  { id: 'INVPA', code: 'VPA', label: 'UPI ID', inputs: [
    { name: 'proxy', label: 'UPI ID (virtual payment address)', type: 'text', pattern: '^[a-zA-Z0-9.\\-_]{2,256}@[a-zA-Z]{2,64}$', placeholder: 'name@bank', required: true },
    { name: 'addressTypeCode', label: '', type: 'hidden', value: 'VPA', required: true }] },
  { id: 'INMBNO', code: 'MBNO', label: 'Mobile number', inputs: [
    { name: 'proxy', label: 'Mobile phone number, including the country code', type: 'tel', pattern: '^\\+91 ?[6-9][0-9]{4} ?[0-9]{5}$', placeholder: '+91 98765 43210', required: true },
    { name: 'addressTypeCode', label: '', type: 'hidden', value: 'MBNO', required: true }] },
  { id: 'INACCT', code: 'ACCT', label: 'Account number with IFSC', inputs: [
    { name: 'accountNumber', label: 'Account number', type: 'text', pattern: '^[0-9]{9,18}$', placeholder: '000123456789', required: true },
    { name: 'finInstId', label: 'IFSC', type: 'text', pattern: '^[A-Z]{4}0[A-Z0-9]{6}$', placeholder: 'HDFC0001234', required: true },
    { name: 'addressTypeCode', label: '', type: 'hidden', value: 'ACCT', required: true }] },
]
const genericAccount = (cc: string): AddressType[] => [
  { id: `${cc}ACCT`, code: 'ACCT', label: 'Account number with bank', inputs: [
    { name: 'accountNumber', label: 'Account number', type: 'text', pattern: '^[0-9]{6,16}$', placeholder: '000123456789', required: true },
    { name: 'finInstId', label: 'Bank BIC', type: 'text', pattern: '^[A-Z0-9]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$', required: true },
    { name: 'addressTypeCode', label: '', type: 'hidden', value: 'ACCT', required: true }] },
]

const requirements: Record<string, Requirement[]> = {
  IN: [
    { name: 'purpose', label: 'Purpose of the payment (RBI purpose code)', type: 'select', required: true, options: [
      { value: 'P1301', label: 'Family maintenance' }, { value: 'P0103', label: 'Payment for goods' },
      { value: 'P1006', label: 'Business services' }, { value: 'P1302', label: 'Personal gift or donation' }] },
    { name: 'creditorTown', label: "Recipient's town or city", type: 'text', required: true },
  ],
  SG: [
    { name: 'purpose', label: 'Purpose of the payment', type: 'select', required: true, options: [
      { value: 'FAMI', label: 'Family support' }, { value: 'GDDS', label: 'Goods' }, { value: 'SALA', label: 'Salary' },
      { value: 'SUPP', label: 'Supplier payment' }, { value: 'OTHR', label: 'Other' }] },
    { name: 'creditorTown', label: "Recipient's town or city", type: 'text', required: false },
  ],
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const fmt = (minor: number) => (minor / 100).toFixed(2)
const toMinor = (s: string) => Math.round(Number(s) * 100)
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : '3f2b1c9e-7a4d-4e8b-9c1a-5d6e7f8a9b0c')

type Stored = { offer: Offer; country: string }
const quotes = new Map<string, Stored>()
const lookups = new Map<string, { displayName: string }>()
const payments = new Map<string, Payment & { t0: number; reject?: { code: string; text: string } }>()

function offer(fxp: string, rate: number, mid: number, req: QuoteRequest, src: string, ccy: string): Offer {
  const fee = destFee[ccy] ?? 0
  const r8 = Math.round(rate * 1e8) / 1e8
  let srcInterbank: number, dstInterbank: number
  if (req.amountType === 'SEND') {
    srcInterbank = toMinor(req.amount) - SOURCE_FEE
    dstInterbank = Math.round(srcInterbank * r8)
  } else {
    dstInterbank = toMinor(req.amount) + fee
    srcInterbank = Math.ceil(dstInterbank / r8)
    while (Math.round(srcInterbank * r8) < dstInterbank) srcInterbank++
    dstInterbank = Math.round(srcInterbank * r8)
  }
  const receive = dstInterbank - fee
  const send = srcInterbank + SOURCE_FEE
  if (srcInterbank <= 0 || receive <= 0) throw new ApiError(400, 'The amount is too small to cover the fees')
  return {
    quoteId: uuid(), fxpName: fxp, rate: r8.toFixed(8),
    spreadBps: Math.round(((mid - r8) / mid) * 10000),
    send: { amount: fmt(send), currency: src },
    sourcePspFee: { amount: fmt(SOURCE_FEE), currency: src },
    destinationPspFee: { amount: fmt(fee), currency: ccy },
    totalFeesInSourceCurrency: { amount: fmt(SOURCE_FEE + Math.round(fee / r8)), currency: src },
    effectiveRate: (receive / send).toFixed(4),
    receive: { amount: fmt(receive), currency: ccy },
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
  }
}

export const mockApi: Api = {
  async me() { return { signedIn: true, mode: 'MOCK' as const, demo: false, testMode: true } },
  async accounts() { await wait(120); return accounts },
  async countries() { await wait(150); return countries },
  async addressTypes(c) { await wait(150); return addressTypes[c] ?? genericAccount(c) },
  async requirements(c) { await wait(100); return requirements[c] ?? [] },
  async quotes(req) {
    await wait(400)
    const a = accounts.find((x) => x.id === req.accountId)
    if (!a) throw new ApiError(404, 'Unknown account')
    const k = countries.find((x) => x.code === req.destinationCountry)
    if (!k || k.code === a.country) throw new ApiError(404, 'Country not reachable')
    const mid = mids[k.currency] / mids[a.currency]
    const offers = FXPS.map((f) => offer(f, mid * (1 - (5 + Math.random() * 45) / 10000), mid, req, a.currency, k.currency))
      .sort((a, b) => Number(b.rate) - Number(a.rate)) // tightest spread = highest rate first
    if (k.maxAmount && Number(offers[0].receive.amount) > Number(k.maxAmount)) throw new ApiError(400, `Above the ${k.name} limit of ${k.currency} ${k.maxAmount}`)
    offers.forEach((o) => quotes.set(o.quoteId, { offer: o, country: k.code }))
    return { chosen: offers[0], offers, referenceRate: mid.toFixed(8) } satisfies QuoteResponse
  },
  async lookup(req: LookupRequest): Promise<LookupResponse> {
    await wait(700)
    const id = uuid()
    const v = (req.values.proxy ?? req.values.accountNumber ?? '').replace(/\s/g, '')
    if (v.endsWith('0000')) return { lookupId: id, status: 'FAILED', reasonCode: 'BE23', reasonText: 'No account is registered for this proxy' }
    const displayName = v === '+6581234567' ? 'W** L***' : 'T** W** L***'
    lookups.set(id, { displayName })
    return { lookupId: id, status: 'VERIFIED', displayName, bankName: 'Destination PSP' }
  },
  async pay(req: PaymentRequest) {
    await wait(500)
    const q = quotes.get(req.quoteId)
    const l = lookups.get(req.lookupId)
    if (!q || !l) throw new ApiError(409, 'The quote or recipient check is no longer valid: start again')
    if (Date.parse(q.offer.expiresAt) < Date.now()) throw new ApiError(409, 'The quote has expired: get a new one', 'DS04')
    if (!/^[0-9]{6}$/.test(req.otp)) throw new ApiError(401, 'The one-time code is not valid', 'AE001')
    const a = accounts.find((x) => x.id === req.accountId)
    if (!a) throw new ApiError(404, 'Unknown account')
    if (toMinor(q.offer.send.amount) > toMinor(a.available.amount)) throw new ApiError(409, 'Not enough money in this account', 'AM04')
    a.available = { ...a.available, amount: fmt(toMinor(a.available.amount) - toMinor(q.offer.send.amount)) } // debit (step 1)
    const uetr = uuid()
    const p = { uetr, accountId: a.id, status: 'SUBMITTED' as const, displayName: l.displayName, send: q.offer.send, receive: q.offer.receive,
      submittedAt: new Date().toISOString(), t0: Date.now(),
      reject: /reject/i.test(req.reference ?? '') ? { code: 'AC04', text: "The recipient's account is closed" } : undefined }
    payments.set(uetr, p)
    return strip(p)
  },
  async payment(uetr) {
    await wait(150)
    const p = payments.get(uetr)
    if (!p) throw new ApiError(404, 'No such payment', 'BE904')
    const age = Date.now() - p.t0
    if (age > 4000 && (p.status === 'SUBMITTED' || p.status === 'PENDING')) {
      if (p.reject) {
        const a = accounts.find((x) => x.id === p.accountId)
        if (a) a.available = { ...a.available, amount: fmt(toMinor(a.available.amount) + toMinor(p.send.amount)) } // refund
      }
      Object.assign(p, p.reject
        ? { status: 'RJCT', reasonCode: p.reject.code, reasonText: p.reject.text, refunded: true, completedAt: new Date().toISOString() }
        : { status: 'ACCC', completedAt: new Date().toISOString() })
    } else if (age > 1500 && p.status === 'SUBMITTED') {
      p.status = 'PENDING'
    }
    return strip(p)
  },
}

function strip(p: Payment & { t0?: number; reject?: unknown }): Payment {
  const { t0: _t0, reject: _r, ...rest } = p
  void _t0; void _r
  return rest
}
