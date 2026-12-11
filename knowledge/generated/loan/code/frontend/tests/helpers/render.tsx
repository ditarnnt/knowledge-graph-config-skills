/** Test helper: renders a component inside the router, toast and session providers the app uses. */
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { Role, SessionUser } from '../../src/api/types';
import { AuthProvider } from '../../src/auth/AuthContext';
import { ToastProvider } from '../../src/components/Toast';

export function sessionUser(role: Role, overrides: Partial<SessionUser> = {}): SessionUser {
  return { id: 1, userId: 'test.user', name: 'Test User', role, approverTier: null, ...overrides };
}

export function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

export function renderApp(ui: ReactElement, options: { role?: Role | null; route?: string; stubLogin?: boolean } = {}) {
  const role = options.role === undefined ? 'SALES_OFFICER' : options.role;
  const session = role ? { token: 'test-token', user: sessionUser(role) } : null;
  return render(
    <MemoryRouter initialEntries={[options.route ?? '/']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider initialSession={session}>
        <ToastProvider>
          <Routes>
            {options.stubLogin !== false && <Route path="/login" element={<p>Login page</p>} />}
            <Route path="*" element={ui} />
          </Routes>
          <LocationProbe />
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}
