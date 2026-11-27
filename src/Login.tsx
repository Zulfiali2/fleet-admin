import { useState, type FormEvent } from 'react';
import { api, type SessionUser } from './api';
import './login.css';

/** Sign-in screen. `admin` is the desktop card; `driver` uses the phone layout and asks for a PIN. */
export function Login({ variant, demo, onSignedIn }: {
  variant: 'admin' | 'driver';
  demo: boolean;
  onSignedIn: (user: SessionUser) => void;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const driver = variant === 'driver';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { user } = await api.login(username, password);
      onSignedIn(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  const form = (
    <form className="login__form" onSubmit={submit} noValidate>
      {error && <div className="callout callout--bad" role="alert">{error}</div>}
      <label className={driver ? 'dfield' : 'field'}>
        Username
        <input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
      </label>
      <label className={driver ? 'dfield' : 'field'}>
        {driver ? 'PIN' : 'Password'}
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          inputMode={driver ? 'numeric' : undefined}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <button type="submit" className={driver ? 'pbtn' : 'btn'} disabled={busy || !username || !password}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      <p className="fine login__help">
        {driver ? 'Forgot your PIN? Ask your manager to reset it.' : 'Forgot your password? Ask your administrator to reset it.'}
      </p>
      {demo && (
        <div className="login__demo">
          <strong>Demo accounts</strong> (development only)
          <br />
          {driver ? 'Drivers: rashid, bilal, suresh, joseph, anwar, faisal, ravi, tariq · PIN 1234' : 'Manager: manager · password fleet-demo'}
        </div>
      )}
    </form>
  );

  if (driver) {
    return (
      <div className="phone">
        <header className="phone__head">
          <div className="phone__hello">Fleet &amp; Transport</div>
          <div className="phone__who">Driver sign-in</div>
        </header>
        <div className="phone__body">{form}</div>
      </div>
    );
  }

  return (
    <div className="login">
      <div className="login__card card">
        <div className="login__brand">Fleet &amp; Transport</div>
        <h1 className="login__title">Sign in to the admin panel</h1>
        {form}
      </div>
      <a className="login__alt" href="#/driver">Driver? Open the driver app →</a>
    </div>
  );
}
