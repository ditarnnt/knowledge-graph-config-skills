import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, buildUrl, setAuthToken, setUnauthorizedHandler } from '../../src/api/client';
import { jsonResponse, mockFetch } from '../helpers';

describe('api/client', () => {
  afterEach(() => {
    setAuthToken(null);
    setUnauthorizedHandler(null);
    vi.unstubAllGlobals();
  });

  it('[CT-HD-010] builds /api/v1 URLs, skips empty query values, sends the Bearer token and unwraps { data, meta }', async () => {
    expect(buildUrl('/tickets', { page: 2, q: '', status: undefined, overdue: true })).toBe('/api/v1/tickets?page=2&overdue=true');
    const fetchMock = mockFetch(jsonResponse(200, { data: [{ id: 1 }], meta: { page: 1, pageSize: 20, total: 1 } }));
    setAuthToken('abc.def.ghi');
    const result = await api.get<Array<{ id: number }>>('/tickets', { page: 1 });
    expect(result).toEqual({ data: [{ id: 1 }], meta: { page: 1, pageSize: 20, total: 1 } });
    const [, init] = fetchMock.mock.calls[0];
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer abc.def.ghi');
  });

  it('[CT-HD-011] throws a typed ApiError from the error envelope (code, status, details, requestId)', async () => {
    mockFetch(
      jsonResponse(409, {
        error: { code: 'INVALID_STATE_TRANSITION', message: 'Transition ASSIGNED -> RESOLVED is not allowed', details: [{ field: 'toStatus', issue: 'x' }] },
        requestId: 'req-123',
      }),
    );
    const error = await api.post('/tickets/1/transitions', { toStatus: 'RESOLVED' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'INVALID_STATE_TRANSITION', requestId: 'req-123' });
    expect((error as ApiError).fieldErrors()).toEqual({ toStatus: 'x' });
  });

  it('[CT-HD-012] calls the unauthorized handler on 401 when a session token exists', async () => {
    const onUnauthorized = vi.fn();
    setAuthToken('expired');
    setUnauthorizedHandler(onUnauthorized);
    mockFetch(jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'Invalid or expired token' }, requestId: 'r' }));
    await expect(api.get('/auth/me')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
});
