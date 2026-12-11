/** Implements: TC-01, SC-01, LON-F01, API-02, BRL-01, BRL-02 */
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { useAuth } from '../auth/AuthContext';
import { HOME_BY_ROLE } from '../auth/roles';

/** Synthetic demo accounts (see README). The shared demo password is documented there, not in code. */
const DEMO_ACCOUNTS = [
  { userId: 'sales.01', label: 'Sales Officer' },
  { userId: 'supv.001', label: 'Sales Supervisor' },
  { userId: 'verif.01', label: 'Verification' },
  { userId: 'credit.01', label: 'Credit Analyst' },
  { userId: 'approver.t1', label: 'Approver T1' },
  { userId: 'letter.off1', label: 'Letter Officer' },
  { userId: 'letter.tl01', label: 'Team Leader' },
  { userId: 'disb.0001', label: 'Disbursement' },
  { userId: 'bizadmin', label: 'Business Admin' },
  { userId: 'useradmin', label: 'User Admin' },
  { userId: 'monitor.01', label: 'Monitoring' },
];

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const signedIn = await login(userId.trim(), password);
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
            <h1>Fleksi Aktif</h1>
            <p className="muted">Retail credit loan application - POC</p>
          </div>
        </div>
        <form onSubmit={submit} className="stack" aria-label="Sign in">
          <ErrorAlert error={error} />
          <FormField label="User ID" htmlFor="userId" required>
            <input id="userId" className="input" autoComplete="username" value={userId} onChange={(e) => setUserId(e.target.value)} />
          </FormField>
          <FormField label="Password" htmlFor="password" required>
            <input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </FormField>
          <button type="submit" className="btn btn--primary btn--block" disabled={busy || !userId || !password}>
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <div className="login__demo">
          <p className="muted">Demo users (synthetic) - the shared password is in the README:</p>
          <div className="button-row">
            {DEMO_ACCOUNTS.map((a) => (
              <button key={a.userId} type="button" className="btn btn--ghost btn--sm" onClick={() => setUserId(a.userId)}>
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
