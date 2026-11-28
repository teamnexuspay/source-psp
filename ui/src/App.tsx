import { NavLink, Navigate, Route, Routes } from 'react-router'
import SetupPage from './pages/SetupPage'
import ConfirmPage from './pages/ConfirmPage'
import StatusPage from './pages/StatusPage'

// The three screens of a NexusPay payment from the Sender's side (README section 6).
export default function App() {
  return (
    <div className="app">
      <header>
        <h1>NexusPay</h1>
        <nav>
          <NavLink to="/setup">1. Setup</NavLink>
          <NavLink to="/confirm">2. Confirm</NavLink>
          <NavLink to="/status">3. Status</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Navigate to="/setup" replace />} />
          <Route path="/setup" element={<SetupPage />} />
          <Route path="/confirm" element={<ConfirmPage />} />
          <Route path="/status" element={<StatusPage />} />
        </Routes>
      </main>
    </div>
  )
}
