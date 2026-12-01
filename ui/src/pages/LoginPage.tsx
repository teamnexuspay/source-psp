import { useState, type FormEvent } from 'react'

export default function LoginPage({ onLogin, onUseLiveApis }: { onLogin: () => void; onUseLiveApis: () => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (username.trim() === 'test' && password === 'test') {
      onLogin()
      return
    }
    setError('Invalid username or password.')
  }

  return (
    <section className="screen">
      <h2>Sign in</h2>
      <p>Sign in as the test user to explore the sample payment journey.</p>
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
        <p className="muted">Demo credentials: username <code>test</code>, password <code>test</code>.</p>
        {error && <p className="error" id="login-error" role="alert">{error}</p>}
        <div className="actions">
          <button type="submit">Log in</button>
          <button type="button" className="secondary" onClick={onUseLiveApis}>Use live APIs</button>
        </div>
      </form>
    </section>
  )
}
