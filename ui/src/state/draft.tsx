import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import type { Account, AddressType, Country, LookupResponse, Offer, QuoteRequest } from '../api/types'

// The payment being set up, across the screens. Kept in sessionStorage so a reload doesn't lose
// it; nothing here is sent anywhere until the Sender presses "Send payment".
export type Draft = {
  account?: Account
  country?: Country
  amount?: QuoteRequest
  offer?: Offer
  offers?: Offer[]
  referenceRate?: string
  addressType?: AddressType
  values?: Record<string, string>
  recipient?: Extract<LookupResponse, { status: 'VERIFIED' }>
  details?: Record<string, string>
  reference?: string
}

const KEY = 'nexuspay.draft'

function load(): Draft {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Draft
  } catch {
    return {}
  }
}

type Ctx = { draft: Draft; update: (d: Partial<Draft>) => void; reset: () => void; clearDraft: () => void }
const DraftContext = createContext<Ctx | null>(null)

export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(load)
  const save = (d: Draft) => {
    try { sessionStorage.setItem(KEY, JSON.stringify(d)) } catch { /* storage unavailable: keep in memory */ }
    return d
  }
  const update = useCallback((d: Partial<Draft>) => setDraft((old) => save({ ...old, ...d })), [])
  // A new payment keeps the chosen account.
  const reset = useCallback(() => setDraft((old) => save({ account: old.account })), [])
  const clearDraft = useCallback(() => setDraft(() => save({})), [])
  return <DraftContext.Provider value={{ draft, update, reset, clearDraft }}>{children}</DraftContext.Provider>
}

export function useDraft(): Ctx {
  const c = useContext(DraftContext)
  if (!c) throw new Error('useDraft outside DraftProvider')
  return c
}
