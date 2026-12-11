import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { Role } from '../../src/api/types';
import { AuthProvider } from '../../src/auth/AuthContext';
import { ProtectedRoute } from '../../src/auth/ProtectedRoute';

function renderAt(path: string, sessionRole: Role | null, roles?: Role[]) {
  const session = sessionRole ? { token: 'test-token', user: { id: 1, name: 'Test User', role: sessionRole } } : null;
  render(
    <AuthProvider initialSession={session}>
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/login" element={<p>Login page</p>} />
          <Route
            path="/secure"
            element={
              <ProtectedRoute roles={roles}>
                <p>Secret content</p>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('ProtectedRoute (route guard)', () => {
  it('[CT-HD-007] redirects an unauthenticated visitor to /login', () => {
    renderAt('/secure', null);
    expect(screen.getByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Secret content')).not.toBeInTheDocument();
  });

  it('[CT-HD-008] shows 403 for a signed-in user without an allowed role and renders content for an allowed role', () => {
    renderAt('/secure', 'REQUESTER', ['SUPERVISOR', 'ADMIN']);
    expect(screen.getByRole('alert')).toHaveTextContent('403');
    expect(screen.queryByText('Secret content')).not.toBeInTheDocument();
  });

  it('[CT-HD-009] renders protected content when the role is allowed', () => {
    renderAt('/secure', 'ADMIN', ['SUPERVISOR', 'ADMIN']);
    expect(screen.getByText('Secret content')).toBeInTheDocument();
  });
});
