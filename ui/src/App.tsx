import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router'
import { DraftProvider, useDraft } from './state/draft'
import LoginPage from './pages/LoginPage'
import SendPage from './pages/SendPage'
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

// The bank app's tab bar from the overview's mock app. Only "Send" (the middle button) does
// anything here: the other tabs belong to the rest of the bank's app.
function BottomNav() {
  const icon = (d: string) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
  return (
    <nav className="tabbar" aria-label="Bank app">
      <span title="Home">{icon('M4 11l8-7 8 7v9H4z M10 20v-6h4v6')}</span>
      <span title="Accounts">{icon('M3 10l9-6 9 6 M5 10v8 M9.5 10v8 M14.5 10v8 M19 10v8 M3 20h18')}</span>
      <Link to="/send/country" className="tab-send" aria-label="Send money">{icon('M5 12h11 M12 7l5 5-5 5')}</Link>
      <span title="History">{icon('M12 7v5l3 2 M4 12a8 8 0 1 0 2.3-5.6 M4 4v3h3')}</span>
      <span title="Settings">{icon('M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M19 12l2-1-1-3-2 .3-1.5-1.5L16.8 4l-3-1-1 2h-1.6l-1-2-3 1 .3 2.8L5 8.3 3 8l-1 3 2 1v1.6l-2 1 1 3 2-.3 1.5 1.5-.3 2.8 3 1 1-2h1.6l1 2 3-1-.3-2.8 1.5-1.5 2 .3 1-3-2-1z')}</span>
    </nav>
  )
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
      <main className="phone">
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
            {/* 01–03 country, amount and rate share one screen, and so do 04–05, as in the overview's mock app */}
            <Route path="/send/country" element={<SendPage />} />
            <Route path="/send/amount" element={<Navigate to="/send/country" replace />} />
            <Route path="/send/quote" element={<Navigate to="/send/country" replace />} />
            <Route path="/send/recipient" element={<RecipientPage />} />
            <Route path="/send/recipient/details" element={<Navigate to="/send/recipient" replace />} />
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
        {(!mockBuild || demoAuthenticated) && <BottomNav />}
      </main>
    </div>
  )
}
