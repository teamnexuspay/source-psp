import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, Outlet, Route, Routes, useNavigate } from 'react-router'
import { DraftProvider, useDraft } from './state/draft'
import LoginPage from './pages/LoginPage'
import SendPage from './pages/SendPage'
import RecipientPage from './pages/RecipientPage'
import ConfirmRecipientPage from './pages/ConfirmRecipientPage'
import DetailsPage from './pages/DetailsPage'
import ReviewPage from './pages/ReviewPage'
import PaymentPage from './pages/PaymentPage'
import { currentSession, isMock, mockBuild, setMockMode, signOut } from './api/client'
import type { Mode } from './api/types'

// The Sender's journey from the NexusPay overview (section 5, screens 01–09), in the Source PSP's
// own app: there is no NexusPay app.
export default function App() {
  return (
    <DraftProvider>
      <AppContent />
    </DraftProvider>
  )
}

const MODE_LABEL: Record<Mode, { name: string; detail: string; avatar: string }> = {
  MOCK: { name: 'Test user', detail: 'Mock: sample data, nothing is sent', avatar: 'T' },
  DEMO: { name: 'Demo user', detail: 'Demo: through the real services, marked as demo', avatar: 'D' },
  LIVE: { name: 'Live', detail: 'Live payments', avatar: 'L' },
}

function AppContent() {
  const [mode, setMode] = useState<Mode | null>(null)
  const [checked, setChecked] = useState(false)
  const { clearDraft } = useDraft()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  // After a reload, pick up the service's session if there is one.
  useEffect(() => {
    currentSession().then((me) => {
      if (me?.mode) {
        setMockMode(false)
        setMode(me.mode)
      }
      setChecked(true)
    })
  }, [])

  function signedIn(m: Mode, browserOnly: boolean) {
    queryClient.clear()
    setMockMode(browserOnly)
    setMode(m)
  }

  async function logout() {
    if (!isMock) {
      await signOut()
    }
    clearDraft()
    queryClient.clear()
    setMockMode(mockBuild)
    setMode(null)
    navigate('/')
  }

  if (!checked) {
    return null
  }
  const label = mode ? MODE_LABEL[mode] : null

  return (
    <div className="app">
      <header>
        <h1>Send money abroad</h1>
        <span className="via">via NexusPay</span>
        {label && (
          <details className="user-menu">
            <summary>
              <span className="user-menu-avatar" aria-hidden="true">{label.avatar}</span>
              <span className="user-menu-name">{label.name}</span>
              <span className="user-menu-caret" aria-hidden="true">⌄</span>
            </summary>
            <div className="user-menu-panel">
              <div className="user-menu-identity">
                <strong>{label.name}</strong>
                <small>{label.detail}</small>
              </div>
              <button type="button" className="secondary" onClick={logout}>Log out</button>
            </div>
          </details>
        )}
      </header>
      {/* Only for test/test answered in the browser: a demo/demo session goes through the real services. */}
      {mode === 'MOCK' && isMock && (
        <p className="demo-banner" role="note">Mock: sample accounts, rates and recipients in this browser. Nothing is sent and no money moves.</p>
      )}
      <main className="phone">
        <Routes>
          <Route
            path="/"
            element={!mode ? <LoginPage onSignedIn={signedIn} /> : <Navigate to="/send/country" replace />}
          />
          <Route element={!mode ? <Navigate to="/" replace /> : <Outlet />}>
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
      </main>
    </div>
  )
}
