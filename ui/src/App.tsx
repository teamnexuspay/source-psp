import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, Outlet, Route, Routes, useNavigate } from 'react-router'
import { DraftProvider, useDraft } from './state/draft'
import LoginPage from './pages/LoginPage'
import CountryPage from './pages/CountryPage'
import AmountPage from './pages/AmountPage'
import QuotePage from './pages/QuotePage'
import AddressTypePage from './pages/AddressTypePage'
import RecipientPage from './pages/RecipientPage'
import ConfirmRecipientPage from './pages/ConfirmRecipientPage'
import DetailsPage from './pages/DetailsPage'
import ReviewPage from './pages/ReviewPage'
import PaymentPage from './pages/PaymentPage'
import { api, isMock, mockBuild, setMockMode } from './api/client'

// Sample data in the browser, or the service (/api/me) running its demo profile or treating this
// sender's payments as tests: say so on every screen.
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
      <AppContent />
    </DraftProvider>
  )
}

function AppContent() {
  const [demoAuthenticated, setDemoAuthenticated] = useState(!mockBuild)
  const { clearDraft } = useDraft()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  function chooseApiMode(mock: boolean) {
    queryClient.clear()
    setMockMode(mock)
    setDemoAuthenticated(true)
  }

  function logoutDemo() {
    clearDraft()
    queryClient.clear()
    setMockMode(mockBuild)
    setDemoAuthenticated(false)
    navigate('/')
  }

  return (
    <div className="app">
      <header>
        <h1>Send money abroad</h1>
        <span className="via">via NexusPay</span>
        {mockBuild && demoAuthenticated && (
          <details className="user-menu">
            <summary>
              <span className="user-menu-avatar" aria-hidden="true">{isMock ? 'T' : 'L'}</span>
              <span className="user-menu-name">{isMock ? 'Test user' : 'Live APIs'}</span>
              <span className="user-menu-caret" aria-hidden="true">⌄</span>
            </summary>
            <div className="user-menu-panel">
              <div className="user-menu-identity">
                <strong>{isMock ? 'Test user' : 'Live API mode'}</strong>
                <small>{isMock ? 'Using sample data' : 'Calling the configured backend'}</small>
              </div>
              <button type="button" className="secondary" onClick={logoutDemo}>Log out</button>
            </div>
          </details>
        )}
      </header>
      {(!mockBuild || demoAuthenticated) && <ModeBanner />}
      <main>
        <Routes>
          <Route
            path="/"
            element={mockBuild && !demoAuthenticated
              ? <LoginPage
                onLogin={() => chooseApiMode(true)}
                onUseLiveApis={() => chooseApiMode(false)}
              />
              : <Navigate to="/send/country" replace />}
          />
          <Route element={mockBuild && !demoAuthenticated ? <Navigate to="/" replace /> : <Outlet />}>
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
          </Route>
        </Routes>
      </main>
    </div>
  )
}
