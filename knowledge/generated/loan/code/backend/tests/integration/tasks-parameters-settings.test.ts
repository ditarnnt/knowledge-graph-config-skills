import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, nid, type TestContext } from '../helpers/testApp';

interface TaskJson {
  id: number; applicationId: number; applicationNo: string; taskType: string; role: string; status: string;
  assigneeId: number | null; assigneeName: string | null; overdue: boolean; dueAt: string;
}

describe('Tasks (API-48, API-49, API-50)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(() => ctx.cleanup());

  const tasksOf = async (user: string, query = ''): Promise<TaskJson[]> =>
    (await (await ctx.as(user)).get(`/tasks${query}`)).body.data as TaskJson[];

  it('IT-LON-101 an empty pool answers "No work available" for Get next work (LON-F32, BRL-70)', async () => {
    const res = await (await ctx.as('edd.001')).post('/tasks/next');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ message: 'No work available' });
  });

  it('IT-LON-102 submitting an application creates a Review task that is assigned automatically to a Sales Supervisor (LON-F32, BRL-69)', async () => {
    const id = await ctx.submitted(nid(700, '00', '10'));
    const all = await tasksOf('supv.001');
    const review = all.find((t) => t.applicationId === id && t.taskType === 'REVIEW');
    expect(review).toMatchObject({ role: 'SALES_SUPERVISOR', status: 'OPEN' });
    expect(review?.assigneeId).not.toBeNull();
    expect(review?.dueAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('IT-LON-103 automatic assignment alternates between users with the fewest open tasks (LON-F32, BRL-69)', async () => {
    const a = await ctx.submitted(nid(700, '00', '11'));
    const b = await ctx.submitted(nid(700, '00', '12'));
    const all = await tasksOf('supv.001');
    const assignee = (id: number) => all.find((t) => t.applicationId === id && t.taskType === 'REVIEW')?.assigneeName;
    expect(assignee(a)).toBeTruthy();
    expect(assignee(b)).toBeTruthy();
    expect(assignee(a)).not.toBe(assignee(b));
  });

  it('IT-LON-104 a user sees own tasks and the role pool only, while the Sales Supervisor sees all tasks (LON-F33, BRL-71)', async () => {
    const supvAll = await tasksOf('supv.001');
    expect(supvAll.length).toBeGreaterThan(0);
    const names = new Set(supvAll.map((t) => t.assigneeName));
    expect(names.size).toBeGreaterThan(1);
    const credit = await tasksOf('credit.01');
    expect(credit.every((t) => t.role === 'CREDIT_ANALYST')).toBe(true);
  });

  it('IT-LON-105 Get next work returns the own open task first and marks it In progress (LON-F32, BRL-70)', async () => {
    const owned = (await tasksOf('supv.001')).find((t) => t.assigneeId !== null && t.status === 'OPEN' && t.taskType === 'REVIEW') as TaskJson;
    expect(owned).toBeTruthy();
    const login = (ctx.db.prepare('SELECT user_id FROM users WHERE id = ?').get(owned.assigneeId) as { user_id: string }).user_id;
    const res = await (await ctx.as(login)).post('/tasks/next');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ assigneeId: owned.assigneeId, status: 'IN_PROGRESS', taskType: 'REVIEW' });
  });

  it('IT-LON-106 filters by status, task type and overdue narrow the list (LON-F34, BRL-72)', async () => {
    const open = await tasksOf('supv.001', '?status=OPEN');
    expect(open.every((t) => t.status === 'OPEN')).toBe(true);
    const review = await tasksOf('supv.001', '?taskType=REVIEW');
    expect(review.every((t) => t.taskType === 'REVIEW')).toBe(true);
    expect(await tasksOf('supv.001', '?overdue=true')).toHaveLength(0);
    ctx.clock.advanceDays(10);
    const overdue = await tasksOf('supv.001', '?overdue=true');
    expect(overdue.length).toBeGreaterThan(0);
    expect(overdue.every((t) => t.overdue && t.status !== 'DONE')).toBe(true);
    expect((await (await ctx.as('supv.001')).get('/tasks?status=BOGUS')).status).toBe(400);
  });

  it('IT-LON-107 only the Sales Supervisor reassigns; the reason is required and the assignee must have the same role (LON-F33, BRL-71)', async () => {
    const supv = await ctx.as('supv.001');
    const task = (await tasksOf('supv.001')).find((t) => t.taskType === 'REVIEW' && t.status !== 'DONE') as TaskJson;
    const credit2 = ctx.db.prepare('SELECT id FROM users WHERE user_id = ?').get('credit.02') as { id: number };
    const supv2 = ctx.db.prepare('SELECT id FROM users WHERE user_id = ?').get('supv.002') as { id: number };
    expect((await (await ctx.as('credit.01')).post(`/tasks/${task.id}/reassign`).send({ assigneeId: supv2.id, reason: 'x' })).status).toBe(403);
    expect((await supv.post(`/tasks/${task.id}/reassign`).send({ assigneeId: supv2.id, reason: '  ' })).status).toBe(400);
    expect((await supv.post(`/tasks/${task.id}/reassign`).send({ assigneeId: credit2.id, reason: 'Wrong role' })).status).toBe(400);
    expect((await supv.post('/tasks/999999/reassign').send({ assigneeId: supv2.id, reason: 'x' })).status).toBe(404);
    const ok = await supv.post(`/tasks/${task.id}/reassign`).send({ assigneeId: supv2.id, reason: 'Workload balance' });
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ assigneeId: supv2.id, status: 'OPEN' });
    const audit = (await (await ctx.as('bizadmin')).get('/audit-events?action=TASK_REASSIGNED')).body.data as Array<{ remarks: string }>;
    expect(audit.some((a) => a.remarks === 'Workload balance')).toBe(true);
  });

  it('IT-LON-108 a finished task cannot be reassigned (LON-F33)', async () => {
    const id = await ctx.submitted(nid(700, '00', '13'));
    await (await ctx.as('supv.001')).post(`/applications/${id}/review`).send({ decision: 'FORWARD' });
    const done = (await tasksOf('supv.001', '?status=DONE')).find((t) => t.applicationId === id) as TaskJson;
    expect(done).toBeTruthy();
    const supv2 = ctx.db.prepare('SELECT id FROM users WHERE user_id = ?').get('supv.002') as { id: number };
    expect((await (await ctx.as('supv.001')).post(`/tasks/${done.id}/reassign`).send({ assigneeId: supv2.id, reason: 'late' })).status).toBe(409);
  });

  it('IT-LON-109 a Sales Officer cannot open the task list or take work (LON-F32, SEC-04)', async () => {
    expect((await (await ctx.as('sales.01')).get('/tasks')).status).toBe(403);
    expect((await (await ctx.as('sales.01')).post('/tasks/next')).status).toBe(403);
  });
});

describe('Task limit per user (BRL-69, MAX_OPEN_TASKS)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(() => ctx.cleanup());

  it('IT-LON-110 with MAX_OPEN_TASKS = 1 a third Review task stays in the pool and is claimed when a supervisor is free (LON-F32, LON-F34, BRL-69)', async () => {
    const admin = await ctx.as('bizadmin');
    expect((await admin.put('/parameters/MAX_OPEN_TASKS').send({ value: 1 })).status).toBe(200);
    const ids = [await ctx.submitted(nid(700, '00', '10')), await ctx.submitted(nid(700, '00', '11')), await ctx.submitted(nid(700, '00', '12'))];
    const all = (await (await ctx.as('supv.001')).get('/tasks?taskType=REVIEW')).body.data as TaskJson[];
    const mine = ids.map((id) => all.find((t) => t.applicationId === id) as TaskJson);
    expect(mine.filter((t) => t.assigneeId !== null)).toHaveLength(2);
    const pooled = mine.find((t) => t.assigneeId === null) as TaskJson;
    expect(pooled).toBeTruthy();
    // Finish the first assigned task: the supervisor is then below the limit and can claim the pooled one.
    const first = mine.find((t) => t.assigneeId !== null) as TaskJson;
    const ownerLogin = (ctx.db.prepare('SELECT user_id FROM users WHERE id = ?').get(first.assigneeId) as { user_id: string }).user_id;
    expect(['supv.001', 'supv.002']).toContain(ownerLogin);
    expect((await (await ctx.as(ownerLogin)).post(`/applications/${first.applicationId}/review`).send({ decision: 'FORWARD' })).status).toBe(200);
    const claimed = await (await ctx.as(ownerLogin)).post('/tasks/next');
    expect(claimed.body.data).toMatchObject({ applicationId: pooled.applicationId, status: 'IN_PROGRESS', assigneeId: first.assigneeId });
  });
});

describe('Parameters (API-51, API-52)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(() => ctx.cleanup());

  it('IT-LON-111 any signed-in user lists the 30 parameters with type, bounds and value (LON-F30, BRL-64)', async () => {
    const res = await (await ctx.as('sales.01')).get('/parameters');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(30);
    expect(res.body.data.find((p: { key: string }) => p.key === 'OFFER_VALID_DAYS')).toMatchObject({ value: '7', valueType: 'INTEGER', minValue: 1, maxValue: 30 });
    expect((await ctx.anon.get('/parameters')).status).toBe(401);
  });

  it('IT-LON-112 only the Business Administrator changes a value; the change is audited as old -> new (LON-F30, LON-F34, BRL-64)', async () => {
    expect((await (await ctx.as('credit.01')).put('/parameters/RECONTEST_DAYS').send({ value: 45 })).status).toBe(403);
    const admin = await ctx.as('bizadmin');
    const res = await admin.put('/parameters/RECONTEST_DAYS').send({ value: 45 });
    expect(res.status).toBe(200);
    expect(res.body.data.value).toBe('45');
    const events = (await admin.get('/audit-events?entityType=PARAMETER')).body.data as Array<{ changes: string; actorName: string }>;
    expect(events[0].changes).toBe('RECONTEST_DAYS: 30 -> 45');
    expect(events[0].actorName).toBeTruthy();
  });

  it('IT-LON-113 values outside the bounds, non-numeric text and fractions for whole numbers are rejected with 400 (LON-F30, BRL-64)', async () => {
    const admin = await ctx.as('bizadmin');
    for (const value of [0, 31, 'abc', '3.5', '']) {
      const res = await admin.put('/parameters/OFFER_VALID_DAYS').send({ value });
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].field).toBe('value');
    }
    expect((await admin.get('/parameters')).body.data.find((p: { key: string }) => p.key === 'OFFER_VALID_DAYS').value).toBe('7');
  });

  it('IT-LON-114 numbers and numeric strings are both accepted and an unknown key is 404 (LON-F30)', async () => {
    const admin = await ctx.as('bizadmin');
    expect((await admin.put('/parameters/OFFER_VALID_DAYS').send({ value: '10' })).body.data.value).toBe('10');
    expect((await admin.put('/parameters/OFFER_VALID_DAYS').send({ value: 12 })).body.data.value).toBe('12');
    expect((await admin.put('/parameters/ANNUAL_RATE').send({ value: 13.5 })).body.data.value).toBe('13.5');
    expect((await admin.put('/parameters/NOT_A_KEY').send({ value: 1 })).status).toBe(404);
  });

  it('IT-LON-115 WORK_DAYS and WORK_HOURS accept only valid text (LON-F34, BRL-68)', async () => {
    const admin = await ctx.as('bizadmin');
    expect((await admin.put('/parameters/WORK_DAYS').send({ value: 'MON,FUNDAY' })).status).toBe(400);
    expect((await admin.put('/parameters/WORK_HOURS').send({ value: '17:00-08:00' })).status).toBe(400);
    expect((await admin.put('/parameters/WORK_HOURS').send({ value: '8-17' })).status).toBe(400);
    expect((await admin.put('/parameters/WORK_DAYS').send({ value: 'mon, tue ,MON' })).body.data.value).toBe('MON,TUE');
    expect((await admin.put('/parameters/WORK_HOURS').send({ value: '09:00-18:00' })).body.data.value).toBe('09:00-18:00');
  });

  it('IT-LON-116 a changed offer validity applies to the next offer only (LON-F34, BRL-65)', async () => {
    const admin = await ctx.as('bizadmin');
    expect((await admin.put('/parameters/OFFER_VALID_DAYS').send({ value: 2 })).status).toBe(200);
    const id = await ctx.inOffer(nid(700, '00', '14'));
    const token = await ctx.offerToken(id);
    const summary = (await ctx.anon.get(`/offers/${token}`)).body.data;
    const days = (Date.parse(summary.validUntil) - ctx.clock.now().getTime()) / 86_400_000;
    expect(days).toBeCloseTo(2, 1);
  });
});

describe('Settings (API-53..API-57)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(() => ctx.cleanup());

  it('IT-LON-117 the verification strategy lists the six types and only the Business Administrator may read or change it (LON-F12, LON-F30)', async () => {
    const admin = await ctx.as('bizadmin');
    const list = (await admin.get('/settings/verification-strategy')).body.data as Array<{ verificationType: string; requirement: string }>;
    expect(list.map((r) => r.verificationType).sort()).toEqual(['DOCUMENT', 'INCOME', 'OTHER', 'PHONE', 'SITE', 'SLIK']);
    expect((await (await ctx.as('credit.01')).get('/settings/verification-strategy')).status).toBe(403);
    expect((await (await ctx.as('credit.01')).put('/settings/verification-strategy/SITE').send({ requirement: 'REQUIRED' })).status).toBe(403);
  });

  it('IT-LON-118 changing a requirement is audited, bad values and unknown types are refused (LON-F12, LON-F30)', async () => {
    const admin = await ctx.as('bizadmin');
    const res = await admin.put('/settings/verification-strategy/SITE').send({ requirement: 'REQUIRED' });
    expect(res.status).toBe(200);
    expect(res.body.data.find((r: { verificationType: string }) => r.verificationType === 'SITE').requirement).toBe('REQUIRED');
    expect((await admin.put('/settings/verification-strategy/SITE').send({ requirement: 'MAYBE' })).status).toBe(400);
    expect((await admin.put('/settings/verification-strategy/NOPE').send({ requirement: 'REQUIRED' })).status).toBe(404);
    const events = (await admin.get('/audit-events?entityType=SETTING')).body.data as Array<{ changes: string }>;
    expect(events[0].changes).toBe('SITE: OPTIONAL -> REQUIRED');
  });

  it('IT-LON-119 a new strategy decides which verification items are created for the next application (LON-F12, BRL-30)', async () => {
    const admin = await ctx.as('bizadmin');
    await admin.put('/settings/verification-strategy/PHONE').send({ requirement: 'NOT_USED' });
    const id = await ctx.inDataCheck(nid(700, '00', '15'));
    const items = (await (await ctx.as('verif.01')).get(`/applications/${id}/verification`)).body.data.items as Array<{ verificationType: string }>;
    expect(items.map((i) => i.verificationType)).not.toContain('PHONE');
    expect(items.map((i) => i.verificationType)).toEqual(expect.arrayContaining(['DOCUMENT', 'INCOME', 'SLIK', 'SITE']));
  });

  it('IT-LON-120 COP items can be added and changed; empty labels and empty patches are refused (LON-F25, LON-F30)', async () => {
    const admin = await ctx.as('bizadmin');
    const before = (await admin.get('/settings/cop-items')).body.data as Array<{ id: number }>;
    expect(before).toHaveLength(5);
    expect((await admin.post('/settings/cop-items').send({ label: '   ' })).status).toBe(400);
    const added = await admin.post('/settings/cop-items').send({ label: 'Customer signature verified' });
    expect(added.status).toBe(201);
    const patched = await admin.patch(`/settings/cop-items/${added.body.data.id}`).send({ label: 'Customer signature checked', sortOrder: 2 });
    expect(patched.body.data).toMatchObject({ label: 'Customer signature checked', sortOrder: 2, isActive: true });
    expect((await admin.patch(`/settings/cop-items/${added.body.data.id}`).send({})).status).toBe(400);
    expect((await admin.patch('/settings/cop-items/999999').send({ label: 'x' })).status).toBe(404);
    expect(((await admin.get('/settings/cop-items')).body.data as unknown[]).length).toBe(6);
    expect((await (await ctx.as('disb.0001')).post('/settings/cop-items').send({ label: 'x' })).status).toBe(403);
  });
});
