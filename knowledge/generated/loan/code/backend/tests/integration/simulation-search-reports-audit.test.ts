import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, nid, type TestContext } from '../helpers/testApp';

describe('Simulation (API-45)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(() => ctx.cleanup());

  it('IT-LON-121 any signed-in user gets instalment, total payment and total interest and nothing is stored (LON-F28)', async () => {
    const before = ctx.db.prepare('SELECT COUNT(*) AS c FROM applications').get() as { c: number };
    const res = await (await ctx.as('sales.01')).get('/simulation?amount=20000000&tenor=24');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      amount: 20_000_000, tenorMonths: 24, annualRate: 12, instalment: 941_469, totalPayment: 22_595_256, totalInterest: 2_595_256,
    });
    const after = ctx.db.prepare('SELECT COUNT(*) AS c FROM applications').get() as { c: number };
    expect(Number(after.c)).toBe(Number(before.c));
    expect((await ctx.anon.get('/simulation?amount=20000000&tenor=24')).status).toBe(401);
  });

  it('IT-LON-122 the product limits are inclusive and values outside them give 400 with a detail per field (LON-F28, BRL-01)', async () => {
    const user = await ctx.as('sales.01');
    expect((await user.get('/simulation?amount=5000000&tenor=6')).status).toBe(200);
    expect((await user.get('/simulation?amount=150000000&tenor=60')).status).toBe(200);
    const low = await user.get('/simulation?amount=4999999&tenor=5');
    expect(low.status).toBe(400);
    expect(low.body.error.details.map((d: { field: string }) => d.field)).toEqual(['amount', 'tenor']);
    expect((await user.get('/simulation?amount=150000001&tenor=60')).status).toBe(400);
    expect((await user.get('/simulation?amount=20000000&tenor=61')).status).toBe(400);
  });

  it('IT-LON-123 missing or non-numeric input is 400 (LON-F28)', async () => {
    const user = await ctx.as('sales.01');
    expect((await user.get('/simulation')).status).toBe(400);
    expect((await user.get('/simulation?amount=abc&tenor=24')).status).toBe(400);
    expect((await user.get('/simulation?amount=20000000.5&tenor=24')).status).toBe(400);
  });

  it('IT-LON-124 a changed annual rate parameter changes the simulation (LON-F28, LON-F34)', async () => {
    await (await ctx.as('bizadmin')).put('/parameters/ANNUAL_RATE').send({ value: 24 });
    const res = await (await ctx.as('sales.01')).get('/simulation?amount=20000000&tenor=24');
    expect(res.body.data.annualRate).toBe(24);
    expect(res.body.data.instalment).toBeGreaterThan(941_469);
  });
});

describe('Search and export (API-58, API-59)', () => {
  let ctx: TestContext;
  let draftId: number;
  let creditId: number;
  let otherId: number;
  beforeAll(async () => {
    ctx = await createTestContext();
    draftId = await ctx.draft(nid(700, '00', '10'), { fullName: 'Alpha Search', requestedAmount: 10_000_000 });
    creditId = await ctx.inCredit(nid(700, '00', '11'), { fullName: 'Bravo Search', requestedAmount: 30_000_000 });
    otherId = await ctx.draft(nid(700, '00', '12'), { fullName: '=SUM(1+1) Formula', requestedAmount: 50_000_000 }, 'sales.02');
  });
  afterAll(() => ctx.cleanup());

  const search = async (user: string, query = '') => (await ctx.as(user)).get(`/applications${query}`);

  it('IT-LON-125 criteria are combined with AND and the response carries paging and masked identity fields (LON-F35, BRL-74)', async () => {
    const all = await search('supv.001');
    expect(all.status).toBe(200);
    expect(all.body.meta).toMatchObject({ page: 1, pageSize: 20, total: 3 });
    const byName = await search('supv.001', '?name=search');
    expect(byName.body.data.map((r: { applicantName: string }) => r.applicantName).sort()).toEqual(['Alpha Search', 'Bravo Search']);
    const both = await search('supv.001', '?name=search&status=CREDIT');
    expect(both.body.data).toHaveLength(1);
    const row = both.body.data[0];
    expect(row).toMatchObject({ id: creditId, status: 'CREDIT', requestedAmount: 30_000_000 });
    expect(row.nationalId).toMatch(/^\*+\d{4}$/);
    expect(row.nationalId).not.toContain(nid(700, '00', '11'));
    expect(row.mobilePhone).toBe('********0000');
  });

  it('IT-LON-126 amount range, owner, status and application number filters narrow the result (LON-F35)', async () => {
    const amount = await search('supv.001', '?amountMin=20000000&amountMax=40000000');
    expect(amount.body.data.map((r: { id: number }) => r.id)).toEqual([creditId]);
    const no = (await search('supv.001', `?applicationNo=${encodeURIComponent((await search('supv.001', '?name=Alpha')).body.data[0].applicationNo)}`)).body.data;
    expect(no.map((r: { id: number }) => r.id)).toEqual([draftId]);
    expect((await search('supv.001', '?status=DISBURSED')).body.meta.total).toBe(0);
    expect((await search('supv.001', '?createdFrom=2999-01-01')).body.meta.total).toBe(0);
    expect((await search('supv.001', '?createdFrom=01-01-2026')).status).toBe(400);
  });

  it('IT-LON-127 a sort field outside the allow-list is 400 and an allowed one orders the result (LON-F35, SEC-10)', async () => {
    const bad = await search('supv.001', '?sort=applicantName');
    expect(bad.status).toBe(400);
    const injection = await search('supv.001', '?sort=id;DROP TABLE applications');
    expect(injection.status).toBe(400);
    const asc = await search('supv.001', '?sort=requestedAmount');
    expect(asc.body.data.map((r: { requestedAmount: number }) => r.requestedAmount)).toEqual([10_000_000, 30_000_000, 50_000_000]);
    const desc = await search('supv.001', '?sort=-requestedAmount');
    expect(desc.body.data[0].requestedAmount).toBe(50_000_000);
    const paged = await search('supv.001', '?pageSize=2&page=2&sort=requestedAmount');
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.meta).toMatchObject({ page: 2, pageSize: 2, total: 3 });
    expect((await search('supv.001', '?pageSize=101')).status).toBe(400);
  });

  it('IT-LON-128 a Sales Officer finds only own applications and the User Administrator has no access (LON-F35, BRL-72)', async () => {
    const own = await search('sales.01');
    expect(own.body.meta.total).toBe(2);
    expect(own.body.data.every((r: { id: number }) => r.id !== otherId)).toBe(true);
    expect((await search('sales.01', '?ownerId=' + 99999)).body.meta.total).toBe(2);
    expect((await search('useradmin')).status).toBe(403);
    expect((await ctx.anon.get('/applications')).status).toBe(401);
  });

  it('IT-LON-129 the export is CSV with masked identity fields and formula-safe cells and follows the filter (LON-F35, SEC-10, SEC-11)', async () => {
    const res = await (await ctx.as('supv.001')).get('/applications/export?sort=requestedAmount');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('applications.csv');
    const lines = res.text.trim().split('\r\n');
    expect(lines[0]).toBe('application_no,applicant,national_id,mobile_phone,status,requested_amount,owner,assignee,risk_band,tier,created_at');
    expect(lines).toHaveLength(4);
    expect(res.text).toContain("'=SUM(1+1) Formula");
    expect(res.text).not.toContain(nid(700, '00', '10'));
    const filtered = await (await ctx.as('supv.001')).get('/applications/export?status=CREDIT');
    expect(filtered.text.trim().split('\r\n')).toHaveLength(2);
    expect((await (await ctx.as('useradmin')).get('/applications/export')).status).toBe(403);
  });
});

describe('Reports (API-60..API-62)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext({ withDemoData: true });
  });
  afterAll(() => ctx.cleanup());

  const range = '?from=2026-01-01&to=2026-12-31';

  it('IT-LON-130 each of the four reports returns title, columns and rows for the range (LON-F36, BRL-73)', async () => {
    const monitor = await ctx.as('monitor.01');
    const expected: Record<string, string[]> = {
      'RPT-01': ['Status', 'Applications', 'Requested amount', 'Structure amount'],
      'RPT-02': ['Stage', 'Tasks done', 'Average working hours', 'Maximum working hours', 'Overdue'],
      'RPT-03': ['Tier', 'Approver', 'Approved', 'Rejected', 'Returned'],
      'RPT-04': ['Date', 'Disbursed', 'Disbursed amount', 'Declined', 'Expired'],
    };
    for (const [code, columns] of Object.entries(expected)) {
      const res = await monitor.get(`/reports/${code}${range}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ code, from: '2026-01-01', to: '2026-12-31', columns });
      expect(res.body.data.title).toBeTruthy();
      expect(Array.isArray(res.body.data.rows)).toBe(true);
    }
  });

  it('IT-LON-131 RPT-01 counts the demo applications by status (LON-F36, ASM-031)', async () => {
    const res = await (await ctx.as('bizadmin')).post(`/reports/RPT-01/refresh`).send({ from: '2000-01-01', to: '2999-12-31' });
    expect(res.status).toBe(200);
    const total = (res.body.data.rows as Array<[string, number]>).reduce((s, r) => s + r[1], 0);
    expect(total).toBe(10);
    const statuses = (res.body.data.rows as Array<[string, number]>).map((r) => r[0]);
    expect(statuses).toEqual(expect.arrayContaining(['DISBURSED', 'REJECTED', 'DRAFT']));
  });

  it('IT-LON-132 a repeat request returns the stored snapshot and refresh builds a new one (LON-F36, BRL-73)', async () => {
    const monitor = await ctx.as('monitor.01');
    const first = await monitor.get(`/reports/RPT-04${range}`);
    ctx.clock.advanceHours(2);
    const again = await monitor.get(`/reports/RPT-04${range}`);
    expect(again.body.data.generatedAt).toBe(first.body.data.generatedAt);
    const refreshed = await monitor.post('/reports/RPT-04/refresh').send({ from: '2026-01-01', to: '2026-12-31' });
    expect(refreshed.body.data.generatedAt > first.body.data.generatedAt).toBe(true);
  });

  it('IT-LON-133 invalid dates, a reversed range and an unknown report code are 400 (LON-F36)', async () => {
    const monitor = await ctx.as('monitor.01');
    expect((await monitor.get('/reports/RPT-01?from=2026-13-01&to=2026-03-01')).status).toBe(400);
    expect((await monitor.get('/reports/RPT-01?from=2026-05-01&to=2026-04-01')).status).toBe(400);
    expect((await monitor.get('/reports/RPT-01?from=today&to=2026-04-01')).status).toBe(400);
    expect((await monitor.get('/reports/RPT-01')).status).toBe(400);
    expect((await monitor.get(`/reports/RPT-09${range}`)).status).toBe(400);
    expect((await monitor.post('/reports/RPT-01/refresh').send({ from: '2026-05-01', to: '2026-04-01' })).status).toBe(400);
  });

  it('IT-LON-134 the CSV export has the report columns and Sales Officer, Credit Analyst and anonymous callers are refused (LON-F36, SEC-04)', async () => {
    const res = await (await ctx.as('supv.001')).get(`/reports/RPT-01/export${range}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text.split('\r\n')[0]).toBe('Status,Applications,Requested amount,Structure amount');
    expect((await (await ctx.as('sales.01')).get(`/reports/RPT-01${range}`)).status).toBe(403);
    expect((await (await ctx.as('credit.01')).get(`/reports/RPT-01${range}`)).status).toBe(403);
    expect((await (await ctx.as('sales.01')).get(`/reports/RPT-01/export${range}`)).status).toBe(403);
    expect((await ctx.anon.get(`/reports/RPT-01${range}`)).status).toBe(401);
  });

  it('IT-LON-135 the daily job stores one snapshot of every report (LON-F36, ASM-043)', async () => {
    const before = ctx.db.prepare('SELECT COUNT(*) AS c FROM report_snapshots').get() as { c: number };
    const res = await (await ctx.as('bizadmin')).post('/admin/jobs/daily');
    expect(res.body.data.snapshots).toBe(4);
    const after = ctx.db.prepare('SELECT COUNT(*) AS c FROM report_snapshots').get() as { c: number };
    expect(Number(after.c) - Number(before.c)).toBe(4);
  });
});

describe('Audit (API-16, API-63)', () => {
  let ctx: TestContext;
  let id: number;
  beforeAll(async () => {
    ctx = await createTestContext();
    id = await ctx.inCredit(nid(700, '00', '10'));
  });
  afterAll(() => ctx.cleanup());

  it('IT-LON-136 the per-application audit tab lists events newest first with the actor and pages (LON-F38, BRL-76)', async () => {
    const res = await (await ctx.as('credit.01')).get(`/applications/${id}/audit?pageSize=5`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.meta.total).toBeGreaterThan(5);
    const stamps = res.body.data.map((e: { createdAt: string }) => e.createdAt);
    expect([...stamps].sort().reverse()).toEqual(stamps);
    const all = (await (await ctx.as('credit.01')).get(`/applications/${id}/audit?pageSize=100`)).body.data as Array<{ action: string; actorName: string | null }>;
    expect(all.map((e) => e.action)).toEqual(expect.arrayContaining(['CREATED', 'STATUS_CHANGED']));
    expect(all.some((e) => e.actorName === null)).toBe(true);
  });

  it('IT-LON-137 the global audit log filters by entity type, action, actor and dates and is limited to two roles; another Sales Officer cannot see the tab (LON-F38, BRL-77)', async () => {
    const admin = await ctx.as('bizadmin');
    const byType = (await admin.get('/audit-events?entityType=APPLICATION&pageSize=100')).body.data as Array<{ entityType: string }>;
    expect(byType.length).toBeGreaterThan(0);
    expect(byType.every((e) => e.entityType === 'APPLICATION')).toBe(true);
    const salesId = (ctx.db.prepare('SELECT id FROM users WHERE user_id = ?').get('sales.01') as { id: number }).id;
    const byActor = (await admin.get(`/audit-events?actorId=${salesId}&pageSize=100`)).body.data as Array<{ actorName: string }>;
    expect(byActor.length).toBeGreaterThan(0);
    expect(new Set(byActor.map((e) => e.actorName)).size).toBe(1);
    expect((await admin.get('/audit-events?from=2999-01-01')).body.meta.total).toBe(0);
    expect((await admin.get('/audit-events?from=yesterday')).status).toBe(400);
    expect((await (await ctx.as('monitor.01')).get('/audit-events')).status).toBe(200);
    expect((await (await ctx.as('credit.01')).get('/audit-events')).status).toBe(403);
    expect((await (await ctx.as('sales.02')).get(`/applications/${id}/audit`)).status).toBe(404);
  });

  it('IT-LON-138 a field change is recorded as "field: old -> new" without document content (LON-F38, SEC-08)', async () => {
    const draft = await ctx.draft(nid(700, '00', '11'));
    await (await ctx.as('sales.01')).put(`/applications/${draft}`).send({ ...ctx.validApplicant(nid(700, '00', '11')), monthlyIncome: 16_000_000 });
    const events = (await (await ctx.as('sales.01')).get(`/applications/${draft}/audit?pageSize=100`)).body.data as Array<{ changes: string | null }>;
    expect(events.some((e) => e.changes?.includes('monthlyIncome: 15000000 -> 16000000'))).toBe(true);
    expect(JSON.stringify(events)).not.toContain('%PDF');
  });
});

describe('Demo data and repeated actions', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext({ withDemoData: true });
  });
  afterAll(() => ctx.cleanup());

  it('IT-LON-139 the demo seed loads 21 users, 10 applications in ten stages and 4 leads, all with synthetic example.com addresses (LON-NF08, LON-NF09, ASM-031)', async () => {
    const users = ctx.db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number };
    expect(Number(users.c)).toBe(21);
    const emails = (ctx.db.prepare('SELECT email FROM users').all() as Array<{ email: string }>).map((u) => u.email);
    expect(emails.every((e) => e.endsWith('@example.com'))).toBe(true);
    const applicantEmails = (ctx.db.prepare('SELECT email FROM applicants WHERE email IS NOT NULL').all() as Array<{ email: string }>).map((a) => a.email);
    expect(applicantEmails.length).toBeGreaterThan(0);
    expect(applicantEmails.every((e) => e.endsWith('@example.com'))).toBe(true);
    const apps = (await (await ctx.as('supv.001')).get('/applications?pageSize=100')).body;
    expect(apps.meta.total).toBe(10);
    expect(new Set(apps.data.map((a: { status: string }) => a.status)).size).toBe(10);
    const leads = (await (await ctx.as('sales.01')).get('/leads?pageSize=100')).body;
    expect(leads.meta.total + ((await (await ctx.as('sales.02')).get('/leads?pageSize=100')).body.meta.total as number)).toBe(4);
  });

  it('IT-LON-140 every seeded user can sign in with the demo password and a wrong password is refused (LON-F01, LON-NF08)', async () => {
    const ids = (ctx.db.prepare('SELECT user_id FROM users').all() as Array<{ user_id: string }>).map((u) => u.user_id);
    expect(ids).toHaveLength(21);
    for (const userId of ids) await ctx.tokenFor(userId);
    expect((await ctx.anon.post('/auth/login').send({ userId: 'sales.01', password: 'wrong' })).status).toBe(401);
  });

  it('IT-LON-141 repeating the final SKK approval or an Approver decision is 409 and changes nothing (LON-F20, LON-F21, RF-033)', async () => {
    const id = await ctx.inApproval(nid(700, '00', '10'));
    const app = (await (await ctx.as('credit.01')).get(`/applications/${id}`)).body.data;
    const approver = await ctx.as(`approver.t${app.tier}`);
    expect((await approver.post(`/applications/${id}/approval/decision`).send({ decision: 'APPROVE', note: '' })).status).toBe(200);
    expect((await approver.post(`/applications/${id}/approval/decision`).send({ decision: 'APPROVE', note: '' })).status).toBe(409);
    await ctx.reviewLetter(id, 'SKK');
    const skk = ((await (await ctx.as('letter.tl01')).get(`/applications/${id}/letters`)).body.data as Array<{ id: number; letterType: string }>).find((l) => l.letterType === 'SKK') as { id: number };
    expect((await (await ctx.as('letter.tl02')).post(`/letters/${skk.id}/review`).send({ decision: 'APPROVE', remarks: '' })).status).toBe(409);
    expect(await ctx.statusOf(id)).toBe('OFFER_SENT');
    const issued = ctx.db.prepare("SELECT COUNT(*) AS c FROM notifications WHERE application_id = ? AND event = 'OFFER_ISSUED'").get(id) as { c: number };
    expect(Number(issued.c)).toBe(1);
  });

  it('IT-LON-142 an unknown route answers 404 in the standard error shape and the health check needs no sign-in (LON-NF01, API-01)', async () => {
    const missing = await ctx.anon.get('/no-such-route');
    expect(missing.status).toBe(404);
    expect(missing.body.error).toHaveProperty('code');
    expect(missing.body).toHaveProperty('requestId');
    const health = await ctx.anon.get('/health');
    expect(health.status).toBe(200);
    expect(health.body.data.status).toBe('ok');
  });
});
