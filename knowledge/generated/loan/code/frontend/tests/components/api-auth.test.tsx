import { act, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, buildUrl, setAuthToken, setUnauthorizedHandler } from '../../src/api/client';
import { AuthProvider, useAuth } from '../../src/auth/AuthContext';
import { ProtectedRoute } from '../../src/auth/ProtectedRoute';
import { ALL_ROLES, HOME_BY_ROLE, ROLE_LABELS, navItemsFor } from '../../src/auth/roles';
import { renderApp } from '../helpers/render';

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  setAuthToken(null);
  setUnauthorizedHandler(null);
});

describe('API client (api/client.ts)', () => {
  it('CT-LON-023 buildUrl adds the /api/v1 prefix and leaves out empty query values (LON-F35, LON-NF06)', () => {
    expect(buildUrl('/tasks')).toBe('/api/v1/tasks');
    expect(buildUrl('/applications', { status: 'CREDIT', name: '', page: 2, owner: undefined, flag: null })).toBe('/api/v1/applications?status=CREDIT&page=2');
  });

  it('CT-LON-024 a successful call returns data and meta and sends the Bearer token (LON-F01, LON-NF06)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { data: [{ id: 1 }], meta: { page: 1, pageSize: 20, total: 1 } }));
    vi.stubGlobal('fetch', fetchMock);
    setAuthToken('abc');
    const result = await api.get<Array<{ id: number }>>('/tasks', { status: 'OPEN' });
    expect(result.data).toEqual([{ id: 1 }]);
    expect(result.meta).toEqual({ page: 1, pageSize: 20, total: 1 });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/tasks?status=OPEN');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc');
  });

  it('CT-LON-025 a JSON body gets a content type; a request without a token sends no Authorization header (LON-F01)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { data: {} }));
    vi.stubGlobal('fetch', fetchMock);
    await api.post('/auth/login', { userId: 'a', password: 'b' });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
    expect(init.body).toBe(JSON.stringify({ userId: 'a', password: 'b' }));
  });

  it('CT-LON-026 an error envelope becomes an ApiError with code, details and request id (LON-NF06)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(400, { error: { code: 'VALIDATION_ERROR', message: 'Invalid', details: [{ field: 'amount', issue: 'Too low' }] }, requestId: 'r-1' }),
      ),
    );
    const error = (await api.get('/simulation').catch((e: unknown) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR', message: 'Invalid', requestId: 'r-1' });
    expect(error.fieldErrors()).toEqual({ amount: 'Too low' });
  });

  it('CT-LON-027 a non-JSON failure and an unreachable server both give a readable ApiError (LON-NF06)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>bad gateway</html>', { status: 502 })));
    const proxy = (await api.get('/x').catch((e: unknown) => e)) as ApiError;
    expect(proxy).toMatchObject({ status: 502, code: 'INTERNAL_ERROR' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const offline = (await api.get('/x').catch((e: unknown) => e)) as ApiError;
    expect(offline).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });

  it('CT-LON-028 a 401 with a token calls the unauthorized handler and a 401 without a token does not (LON-F01, SEC-01)', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const unauthorized = () => jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Sign in', details: [] } });
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(unauthorized())));
    await api.get('/tasks').catch(() => undefined);
    expect(handler).not.toHaveBeenCalled();
    setAuthToken('expired');
    await api.get('/tasks').catch(() => undefined);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('CT-LON-029 an upload sends multipart form data without forcing a content type (LON-F05)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(201, { data: { id: 5 } }));
    vi.stubGlobal('fetch', fetchMock);
    await api.upload('/applications/1/documents', new File(['x'], 'ktp.pdf', { type: 'application/pdf' }), { docType: 'KTP' });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get('docType')).toBe('KTP');
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
  });

  it('CT-LON-030 a download returns the blob and the file name chosen by the server (LON-F35, LON-F36)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('a,b', { status: 200, headers: { 'Content-Disposition': 'attachment; filename="applications.csv"' } })));
    const result = await api.download('/applications/export', undefined, 'fallback.csv');
    expect(result.fileName).toBe('applications.csv');
    expect(await result.blob.text()).toBe('a,b');
  });
});

describe('Role navigation (auth/roles.ts)', () => {
  it('CT-LON-031 every role has a home page and a label (LON-F31)', () => {
    for (const role of ALL_ROLES) {
      expect(HOME_BY_ROLE[role]).toMatch(/^\//);
      expect(ROLE_LABELS[role]).toBeTruthy();
    }
    expect(ALL_ROLES).toHaveLength(12);
  });

  it('CT-LON-032 the menu follows the role: Sales Officer sees Leads and not Audit; Monitoring sees Reports and Audit (LON-F31)', () => {
    const sales = navItemsFor('SALES_OFFICER').map((i) => i.label);
    expect(sales).toEqual(expect.arrayContaining(['Leads', 'New application', 'Search', 'Simulation']));
    expect(sales).not.toContain('Audit log');
    expect(sales).not.toContain('Reports');
    const monitor = navItemsFor('MONITORING_USER').map((i) => i.label);
    expect(monitor).toEqual(expect.arrayContaining(['Reports', 'Audit log']));
    expect(navItemsFor('USER_ADMIN').map((i) => i.label)).toContain('Users');
    expect(navItemsFor('BUSINESS_ADMIN').map((i) => i.label)).toContain('Parameters');
    expect(navItemsFor('CREDIT_ANALYST').map((i) => i.label)).toContain('My work');
  });
});

describe('Session and route guard', () => {
  it('CT-LON-033 a signed-out visitor is sent to /login (LON-F01, SEC-02)', () => {
    renderApp(<ProtectedRoute><p>Secret</p></ProtectedRoute>, { role: null, route: '/work' });
    expect(screen.queryByText('Secret')).not.toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });

  it('CT-LON-034 a signed-in user with a role that is not allowed sees "403 - Not allowed" (LON-F31, SEC-02)', () => {
    renderApp(<ProtectedRoute roles={['BUSINESS_ADMIN']}><p>Secret</p></ProtectedRoute>, { role: 'SALES_OFFICER' });
    expect(screen.getByRole('alert')).toHaveTextContent('403 - Not allowed');
    expect(screen.queryByText('Secret')).not.toBeInTheDocument();
  });

  it('CT-LON-035 a user with an allowed role, or a route without role limits, sees the page (LON-F31)', () => {
    const { unmount } = renderApp(<ProtectedRoute roles={['BUSINESS_ADMIN', 'SALES_OFFICER']}><p>Allowed page</p></ProtectedRoute>, { role: 'SALES_OFFICER' });
    expect(screen.getByText('Allowed page')).toBeInTheDocument();
    unmount();
    renderApp(<ProtectedRoute><p>Any role</p></ProtectedRoute>, { role: 'MONITORING_USER' });
    expect(screen.getByText('Any role')).toBeInTheDocument();
  });

  it('CT-LON-036 login stores the session for the tab and logout clears it (LON-F01, SEC-01)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(200, { data: { token: 't1', tokenType: 'Bearer', expiresIn: '8h', user: { id: 3, userId: 'credit.01', name: 'Cici', role: 'CREDIT_ANALYST', approverTier: null } } }),
      ),
    );
    const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider initialSession={null}>{children}</AuthProvider>;
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toBeNull();
    await act(async () => {
      await result.current.login('credit.01', 'secret');
    });
    expect(result.current.user?.role).toBe('CREDIT_ANALYST');
    expect(result.current.hasRole('CREDIT_ANALYST')).toBe(true);
    expect(result.current.hasRole('APPROVER')).toBe(false);
    expect(sessionStorage.getItem('loan.session')).toContain('t1');
    act(() => result.current.logout());
    await waitFor(() => expect(result.current.user).toBeNull());
    expect(sessionStorage.getItem('loan.session')).toBeNull();
  });

  it('CT-LON-037 useAuth outside the provider is a programming error (LON-F01)', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used inside <AuthProvider>');
    quiet.mockRestore();
  });

  it('CT-LON-038 a failed login keeps the user signed out and passes the API error on (LON-F01)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Wrong user ID or password', details: [] } })));
    const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider initialSession={null}>{children}</AuthProvider>;
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(async () => {
      await expect(result.current.login('x', 'y')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    });
    expect(result.current.user).toBeNull();
  });
});
