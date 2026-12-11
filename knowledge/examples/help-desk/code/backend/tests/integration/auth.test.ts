import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, DEMO_PASSWORD, USERS, type TestContext } from '../helpers/testApp';

describe('Auth & platform conventions (/api/v1/auth, envelope, request id)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(() => ctx.cleanup());

  it('[IT-HD-001] logs in every seeded role and returns a Bearer JWT with sub/role/name claims', async () => {
    for (const [key, email] of Object.entries(USERS)) {
      const res = await request(ctx.app).post('/api/v1/auth/login').send({ email, password: DEMO_PASSWORD });
      expect(res.status, key).toBe(200);
      expect(res.body.data).toMatchObject({ tokenType: 'Bearer', expiresIn: '8h' });
      const payload = JSON.parse(Buffer.from(res.body.data.token.split('.')[1], 'base64url').toString());
      expect(payload).toMatchObject({ sub: String(res.body.data.user.id), role: res.body.data.user.role, name: res.body.data.user.name });
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    }
  });

  it('[IT-HD-002] rejects a wrong password and an unknown e-mail with the same 401 UNAUTHENTICATED message', async () => {
    const wrong = await request(ctx.app).post('/api/v1/auth/login').send({ email: USERS.requester, password: 'wrong-password' });
    const unknown = await request(ctx.app).post('/api/v1/auth/login').send({ email: 'nobody@example.com', password: 'whatever' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error).toEqual({ code: 'UNAUTHENTICATED', message: 'Invalid email or password' });
    expect(unknown.body.error).toEqual(wrong.body.error);
  });

  it('[IT-HD-003] validates the login body and returns field-level details', async () => {
    const res = await request(ctx.app).post('/api/v1/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([
        { field: 'email', issue: 'Must be a valid e-mail address' },
        { field: 'password', issue: 'Required' },
      ]),
    );
  });

  it('[IT-HD-004] protects routes: missing, malformed or tampered tokens get 401', async () => {
    expect((await request(ctx.app).get('/api/v1/tickets')).status).toBe(401);
    expect((await request(ctx.app).get('/api/v1/tickets').set('Authorization', 'Basic abc')).status).toBe(401);
    const token = await ctx.tokenFor('requester');
    const tampered = `${token.slice(0, -4)}AAAA`;
    const res = await request(ctx.app).get('/api/v1/tickets').set('Authorization', `Bearer ${tampered}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('[IT-HD-005] GET /auth/me returns the current user profile without credentials', async () => {
    const res = await (await ctx.as('supervisor')).get('/api/v1/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ email: USERS.supervisor, fullName: 'Sari Supervisor', role: 'SUPERVISOR', isActive: true });
    expect(res.body.data).not.toHaveProperty('passwordHash');
  });

  it('[IT-HD-006] echoes a valid incoming X-Request-Id, otherwise generates a UUID, and puts it in error envelopes', async () => {
    const echoed = await request(ctx.app).get('/api/v1/health').set('X-Request-Id', 'client-req-12345');
    expect(echoed.headers['x-request-id']).toBe('client-req-12345');
    const generated = await request(ctx.app).get('/api/v1/health');
    expect(generated.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    const unsafe = await request(ctx.app).get('/api/v1/health').set('X-Request-Id', '<script>');
    expect(unsafe.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    const error = await request(ctx.app).get('/api/v1/tickets');
    expect(error.body.requestId).toBe(error.headers['x-request-id']);
  });

  it('[IT-HD-007] unknown routes return NOT_FOUND and malformed JSON returns VALIDATION_ERROR (standard envelope)', async () => {
    const missing = await request(ctx.app).get('/api/v1/does-not-exist');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
    const malformed = await request(ctx.app).post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error).toMatchObject({ code: 'VALIDATION_ERROR', message: 'Malformed JSON request body' });
  });

  it('[IT-HD-042] health endpoint responds with the success envelope', async () => {
    const res = await request(ctx.app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { status: 'ok', time: expect.any(String) } });
  });
});
