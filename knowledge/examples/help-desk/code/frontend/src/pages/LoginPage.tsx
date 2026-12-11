import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { useAuth } from '../auth/AuthContext';
import { HOME_BY_ROLE } from '../auth/roles';

/** Synthetic demo accounts (see README). The shared demo password is documented there, not in code. */
const DEMO_ACCOUNTS = [
  { email: 'alice.requester@example.com', label: 'Requester' },
  { email: 'andi.agent@example.com', label: 'Agent' },
  { email: 'sari.supervisor@example.com', label: 'Supervisor' },
  { email: 'adam.admin@example.com', label: 'Admin' },
];

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const signedIn = await login(email, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : HOME_BY_ROLE[signedIn.role], { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login__panel card">
        <div className="login__brand">
          <span className="sidebar__logo" aria-hidden="true">+</span>
          <div>
            <h1>HelpDesk Lite</h1>
            <p className="muted">Internal IT help-desk · reference application</p>
          </div>
        </div>
        <form onSubmit={submit} className="stack" aria-label="Sign in">
          <ErrorAlert error={error} />
          <FormField label="E-mail" htmlFor="email" required>
            <input id="email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
          <FormField label="Password" htmlFor="password" required>
            <input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </FormField>
          <button type="submit" className="btn btn--primary btn--block" disabled={busy || !email || !password}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <div className="login__demo">
          <p className="muted">Demo accounts (synthetic) — password in README:</p>
          <div className="button-row">
            {DEMO_ACCOUNTS.map((a) => (
              <button key={a.email} type="button" className="btn btn--ghost btn--sm" onClick={() => setEmail(a.email)}>
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
