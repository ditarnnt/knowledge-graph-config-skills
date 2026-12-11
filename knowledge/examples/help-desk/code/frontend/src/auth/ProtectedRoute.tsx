/**
 * Route guard: unauthenticated users go to /login; users without one of `roles` see a 403 page.
 * Usage: <ProtectedRoute roles={['SUPERVISOR', 'ADMIN']}><AllTicketsPage /></ProtectedRoute>
 */
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { Role } from '../api/types';
import { useAuth } from './AuthContext';

export function ProtectedRoute({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="card empty-state" role="alert">
        <h2>403 - Not allowed</h2>
        <p>Your role ({user.role}) cannot open this page.</p>
      </div>
    );
  }
  return <>{children}</>;
}
