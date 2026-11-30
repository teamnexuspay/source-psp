import { Navigate, Route, Routes } from 'react-router'
import { DraftProvider } from './state/draft'
import CountryPage from './pages/CountryPage'
import AmountPage from './pages/AmountPage'
import QuotePage from './pages/QuotePage'
import AddressTypePage from './pages/AddressTypePage'
import RecipientPage from './pages/RecipientPage'
import ConfirmRecipientPage from './pages/ConfirmRecipientPage'
import DetailsPage from './pages/DetailsPage'
import ReviewPage from './pages/ReviewPage'
import PaymentPage from './pages/PaymentPage'
import { useQuery } from '@tanstack/react-query'
import { api, isMock } from './api/client'

// Built as the browser-only demo, or told by the service (/api/me) that it runs the demo profile or
// that this sender's payments are tests: say so on every screen.
function ModeBanner() {
  const me = useQuery({ queryKey: ['me'], queryFn: () => api.me(), staleTime: Infinity, retry: false })
  if (isMock || me.data?.demo) {
    return <p className="demo-banner" role="note">Demo: sample accounts, rates and recipients. Nothing is sent and no money moves.</p>
  }
  if (me.data?.testMode) {
    return <p className="demo-banner" role="note">Test mode: payments use simulated money only.</p>
  }
  return null
}

// The Sender's journey from the NexusPay overview (section 5, screens 01–09), in the Source PSP's
// own app: there is no NexusPay app.
export default function App() {
  return (
    <DraftProvider>
      <div className="app">
        <header>
          <h1>Send money abroad</h1>
          <span className="via">via NexusPay</span>
        </header>
        <ModeBanner />
        <main>
          <Routes>
            <Route path="/" element={<Navigate to="/send/country" replace />} />
            <Route path="/send/country" element={<CountryPage />} />
            <Route path="/send/amount" element={<AmountPage />} />
            <Route path="/send/quote" element={<QuotePage />} />
            <Route path="/send/recipient" element={<AddressTypePage />} />
            <Route path="/send/recipient/details" element={<RecipientPage />} />
            <Route path="/send/recipient/confirm" element={<ConfirmRecipientPage />} />
            <Route path="/send/details" element={<DetailsPage />} />
            <Route path="/send/review" element={<ReviewPage />} />
            <Route path="/payments/:uetr" element={<PaymentPage />} />
            {/* earlier route names */}
            <Route path="/setup" element={<Navigate to="/send/country" replace />} />
            <Route path="/confirm" element={<Navigate to="/send/review" replace />} />
            <Route path="/status" element={<Navigate to="/send/country" replace />} />
            <Route path="*" element={<Navigate to="/send/country" replace />} />
          </Routes>
        </main>
      </div>
    </DraftProvider>
  )
}
