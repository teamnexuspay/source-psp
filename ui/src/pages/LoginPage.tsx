import { useState, type FormEvent } from 'react'
import { mockBuild, signIn } from '../api/client'
import type { Mode } from '../api/types'
import { ApiError } from '../api/types'

/**
 * Sign-in. test/test is mock (sample data, nothing leaves source-psp); demo/demo is demo (real calls to the next
 * services, marked as demo); other users are live. In the browser-only build (VITE_MOCK=1) test/test is answered in
 * the browser; everything else signs in on the service.
 */
export default function LoginPage({ onSignedIn }: { onSignedIn: (mode: Mode, browserOnly: boolean) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (mockBuild && username.trim() === 'test' && password === 'test') {
      onSignedIn('MOCK', true)
      return
    }
    setBusy(true)
    try {
      const session = await signIn(username.trim(), password)
      onSignedIn(session.mode, false)
    } catch (e) {
      setError(e instanceof ApiError && e.status === 401 ? 'Invalid username or password.'
        : e instanceof Error ? e.message : 'Could not sign in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="screen">
      <h2>Sign in</h2>
      <p>Sign in to send money abroad.</p>
      <form onSubmit={submit}>
        <label className="field">
          <span>Username</span>
          <input
            autoComplete="username"
            name="username"
            required
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            autoComplete="current-password"
            name="password"
            required
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'login-error' : undefined}
          />
        </label>
        <p className="muted">
          Mock: <code>test</code> / <code>test</code> (sample data, nothing is sent).
          Demo: <code>demo</code> / <code>demo</code> (goes through the real services, marked as demo).
        </p>
        {error && <p className="error" id="login-error" role="alert">{error}</p>}
        <div className="actions">
          <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Log in'}</button>
        </div>
      </form>
    </section>
  )
}
