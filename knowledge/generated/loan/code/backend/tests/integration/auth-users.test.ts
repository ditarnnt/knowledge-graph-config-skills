import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { API, DEMO_PASSWORD, createTestContext, nid, type TestContext } from '../helpers/testApp';

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(() => ctx.cleanup());

describe('Auth and platform (API-01..API-03)', () => {
  it('IT-LON-001 GET /health answers 200 with status ok and a request id header (LON-NF07, LON-NF03)', async () => {
    const res = await ctx.anon.get('/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('IT-LON-002 a valid X-Request-Id is echoed and an unsafe one is replaced (LON-NF03)', async () => {
    const good = await request(ctx.app).get(`${API}/health`).set('X-Request-Id', 'trace-12345678');
    expect(good.headers['x-request-id']).toBe('trace-12345678');
    const bad = await request(ctx.app).get(`${API}/health`).set('X-Request-Id', 'bad id with spaces!');
    expect(bad.headers['x-request-id']).not.toBe('bad id with spaces!');
    expect(bad.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('IT-LON-003 signs in as every one of the twelve roles and returns a Bearer token and the user (LON-F01)', async () => {
    const users: Array<[string, string]> = [
      ['sales.01', 'SALES_OFFICER'], ['supv.001', 'SALES_SUPERVISOR'], ['edd.001', 'EDD_OFFICER'], ['verif.01', 'VERIFICATION_OFFICER'],
      ['credit.01', 'CREDIT_ANALYST'], ['approver.t1', 'APPROVER'], ['letter.off1', 'LETTER_OFFICER'], ['letter.tl01', 'LETTER_TEAM_LEADER'],
      ['disb.0001', 'DISBURSEMENT_OFFICER'], ['bizadmin', 'BUSINESS_ADMIN'], ['useradmin', 'USER_ADMIN'], ['monitor.01', 'MONITORING_USER'],
    ];
    for (const [userId, role] of users) {
      const res = await ctx.anon.post('/auth/login').send({ userId, password: DEMO_PASSWORD });
      expect(res.status, userId).toBe(200);
      expect(res.body.data).toMatchObject({ tokenType: 'Bearer', expiresIn: '8h', user: { userId, role } });
      expect(res.body.data.token.split('.')).toHaveLength(3);
    }
  });

  it('IT-LON-004 a wrong password, an unknown user and a missing field give the same 401 or a 400 (LON-F01, BRL-01)', async () => {
    const wrong = await ctx.anon.post('/auth/login').send({ userId: 'sales.01', password: 'wrong' });
    const unknown = await ctx.anon.post('/auth/login').send({ userId: 'nobody', password: DEMO_PASSWORD });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
    expect(unknown.body.error.code).toBe('UNAUTHENTICATED');
    const missing = await ctx.anon.post('/auth/login').send({ userId: 'sales.01' });
    expect(missing.status).toBe(400);
    expect(missing.body.error.details[0].field).toBe('password');
  });

  it('IT-LON-005 GET /auth/me returns the current user and rejects a missing or bad token (LON-F01)', async () => {
    const me = await (await ctx.as('approver.t2')).get('/auth/me');
    expect(me.body.data).toMatchObject({ userId: 'approver.t2', role: 'APPROVER', approverTier: 2 });
    expect((await ctx.anon.get('/auth/me')).status).toBe(401);
    const bad = await request(ctx.app).get(`${API}/auth/me`).set('Authorization', 'Bearer not.a.token');
    expect(bad.status).toBe(401);
    expect(bad.body.error.message).toBe('Invalid or expired token');
  });

  it('IT-LON-006 an unknown route gives the 404 error envelope with the request id (LON-NF01, LON-NF03)', async () => {
    const res = await ctx.anon.get('/nothing-here');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
  });

  it('IT-LON-007 malformed JSON gives 400 VALIDATION_ERROR (LON-NF01, LON-NF02)', async () => {
    const res = await request(ctx.app).post(`${API}/auth/login`).set('Content-Type', 'application/json').send('{"userId": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('User access (API-04, API-05)', () => {
  it('IT-LON-008 the User Administrator lists users with search and role filters, and a Sales Officer is refused (LON-F31)', async () => {
    const admin = await ctx.as('useradmin');
    const all = await admin.get('/users?pageSize=100');
    expect(all.body.meta.total).toBe(21);
    const approvers = await admin.get('/users?role=APPROVER');
    expect(approvers.body.data.map((u: { userId: string }) => u.userId).sort()).toEqual(['approver.t1', 'approver.t2', 'approver.t3']);
    const found = await admin.get('/users?q=approver.t3');
    expect(found.body.meta.total).toBe(1);
    expect((await (await ctx.as('sales.01')).get('/users')).status).toBe(403);
    expect((await (await ctx.as('supv.001')).get('/users')).status).toBe(200);
  });

  it('IT-LON-009 changing a role, tier or active flag works, is audited, and an inactive user cannot sign in (LON-F31)', async () => {
    const admin = await ctx.as('useradmin');
    const list = await admin.get('/users?q=sales.02');
    const target = list.body.data[0];
    const off = await admin.patch(`/users/${target.id}`).send({ isActive: false });
    expect(off.status).toBe(200);
    expect(off.body.data.isActive).toBe(false);
    const login = await ctx.anon.post('/auth/login').send({ userId: 'sales.02', password: DEMO_PASSWORD });
    expect(login.status).toBe(401);
    await admin.patch(`/users/${target.id}`).send({ isActive: true });
    expect((await ctx.anon.post('/auth/login').send({ userId: 'sales.02', password: DEMO_PASSWORD })).status).toBe(200);
    const bizadmin = await ctx.as('bizadmin');
    const audit = await bizadmin.get('/audit-events?entityType=USER');
    expect(audit.body.meta.total).toBeGreaterThanOrEqual(2);
  });

  it('IT-LON-010 a user cannot change their own access and an empty change or a missing tier is refused (LON-F31, BRL-66)', async () => {
    const admin = await ctx.as('useradmin');
    const me = (await admin.get('/auth/me')).body.data;
    expect((await admin.patch(`/users/${me.id}`).send({ isActive: false })).status).toBe(403);
    const sales = (await admin.get('/users?q=sales.01')).body.data[0];
    expect((await admin.patch(`/users/${sales.id}`).send({})).status).toBe(400);
    const noTier = await admin.patch(`/users/${sales.id}`).send({ role: 'APPROVER' });
    expect(noTier.status).toBe(400);
    expect(noTier.body.error.details[0].field).toBe('approverTier');
    expect((await admin.patch('/users/9999').send({ isActive: true })).status).toBe(404);
  });
});

describe('Role and ownership guard (LON-F01, LON-NF06)', () => {
  it('IT-LON-011 every protected route answers 401 without a token (LON-F01)', async () => {
    for (const [method, url] of [['get', '/applications'], ['get', '/tasks'], ['get', '/parameters'], ['get', '/users'], ['post', '/applications'], ['get', '/leads']] as const) {
      const res = await request(ctx.app)[method](`${API}${url}`);
      expect(res.status, `${method} ${url}`).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    }
  });

  it('IT-LON-012 a Sales Officer cannot open another officer’s application: it looks like 404 (LON-F01, LON-F35)', async () => {
    const id = await ctx.draft(nid(700, '00', '21'));
    expect((await (await ctx.as('sales.02')).get(`/applications/${id}`)).status).toBe(404);
    expect((await (await ctx.as('sales.01')).get(`/applications/${id}`)).status).toBe(200);
    expect((await (await ctx.as('supv.001')).get(`/applications/${id}`)).status).toBe(200);
  });

  it('IT-LON-013 an invalid path id gives 400 and an unknown id gives 404 (LON-NF02)', async () => {
    const credit = await ctx.as('credit.01');
    expect((await credit.get('/applications/abc')).status).toBe(400);
    expect((await credit.get('/applications/0')).status).toBe(400);
    expect((await credit.get('/applications/999999')).status).toBe(404);
  });
});
