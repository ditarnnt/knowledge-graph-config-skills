/** Implements: TC-01, LON-F31 */
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { navItemsFor, ROLE_LABELS } from '../auth/roles';
import { useAuth } from '../auth/AuthContext';

/** App shell: role-aware sidebar navigation + top bar with the signed-in user. */
export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;

  const onLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar__brand">
          <span className="sidebar__logo" aria-hidden="true">+</span>
          <span>
            Fleksi <strong>Aktif</strong>
          </span>
        </div>
        <nav aria-label="Main">
          <ul className="sidebar__nav">
            {navItemsFor(user.role).map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end className={({ isActive }) => `sidebar__link${isActive ? ' sidebar__link--active' : ''}`}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <p className="sidebar__footnote">Retail credit loan POC - synthetic data, mock adapters</p>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="topbar__user">
            <span className="avatar" aria-hidden="true">
              {user.name.charAt(0)}
            </span>
            <div>
              <div className="topbar__name">{user.name}</div>
              <div className="topbar__role">
                {ROLE_LABELS[user.role]}
                {user.approverTier ? ` - tier ${user.approverTier}` : ''}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onLogout}>
            Sign out
          </button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
