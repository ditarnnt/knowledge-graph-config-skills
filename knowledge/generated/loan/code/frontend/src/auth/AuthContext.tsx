/**
 * Implements: TC-01, LON-F01, SEC-01
 * Session state (token + user) for the whole app.
 * The token is kept in sessionStorage for this POC (cleared when the tab closes).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setAuthToken, setUnauthorizedHandler } from '../api/client';
import type { LoginResult, Role, SessionUser } from '../api/types';

const STORAGE_KEY = 'loan.session';

interface Session {
  token: string;
  user: SessionUser;
}

export interface AuthContextValue {
  user: SessionUser | null;
  login: (userId: string, password: string) => Promise<SessionUser>;
  logout: () => void;
  hasRole: (...roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children, initialSession }: { children: ReactNode; initialSession?: Session | null }) {
  const [session, setSession] = useState<Session | null>(() => {
    const restored = initialSession !== undefined ? initialSession : readSession();
    setAuthToken(restored?.token ?? null);
    return restored;
  });

  const logout = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY);
    setAuthToken(null);
    setSession(null);
  }, []);

  const login = useCallback(async (userId: string, password: string) => {
    const { data } = await api.post<LoginResult>('/auth/login', { userId, password });
    const next = { token: data.token, user: data.user };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setAuthToken(next.token);
    setSession(next);
    return data.user;
  }, []);

  // Expired or revoked token anywhere in the app -> back to the login page.
  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      login,
      logout,
      hasRole: (...roles) => !!session && roles.includes(session.user.role),
    }),
    [session, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
