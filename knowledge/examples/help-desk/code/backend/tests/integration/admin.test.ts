import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/testApp';

describe('Admin features: categories, system parameters, audit API', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(() => ctx.cleanup());

  it('[IT-HD-038] category CRUD with validation and uniqueness (CONFLICT) rules', async () => {
    const admin = await ctx.as('admin');
    const created = await admin.post('/api/v1/categories').send({ code: 'mobile', name: 'Mobile Devices', defaultPriority: 'MEDIUM', slaHours: 12 });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ code: 'MOBILE', name: 'Mobile Devices', isActive: true, description: null });

    const dupCode = await admin.post('/api/v1/categories').send({ code: 'MOBILE', name: 'Phones', defaultPriority: 'LOW', slaHours: 10 });
    expect(dupCode.status).toBe(409);
    expect(dupCode.body.error.details).toEqual([{ field: 'code', issue: 'Must be unique' }]);
    const dupName = await admin.post('/api/v1/categories').send({ code: 'PHONES', name: 'mobile devices', defaultPriority: 'LOW', slaHours: 10 });
    expect(dupName.status).toBe(409);

    const invalid = await admin.post('/api/v1/categories').send({ code: '1x', name: 'ab', defaultPriority: 'NOW', slaHours: 0 });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details.map((d: { field: string }) => d.field).sort()).toEqual(['code', 'defaultPriority', 'name', 'slaHours']);

    const updated = await admin.patch(`/api/v1/categories/${created.body.data.id}`).send({ slaHours: 6, description: 'Phones and tablets' });
    expect(updated.body.data).toMatchObject({ slaHours: 6, description: 'Phones and tablets', code: 'MOBILE' });
    const codeChange = await admin.patch(`/api/v1/categories/${created.body.data.id}`).send({ code: 'OTHER' });
    expect(codeChange.status).toBe(400); // code is immutable (unknown key rejected)

    expect((await admin.delete(`/api/v1/categories/${created.body.data.id}`)).status).toBe(204);
    expect((await admin.get(`/api/v1/categories/${created.body.data.id}`)).status).toBe(404);

    await ctx.createTicket();
    const inUse = await admin.delete(`/api/v1/categories/${ctx.categoryId('HARDWARE')}`);
    expect(inUse.status).toBe(409);
    expect(inUse.body.error.message).toMatch(/deactivate it instead/);

    const audit = await admin.get('/api/v1/audit-events?entityType=CATEGORY&pageSize=100');
    expect(audit.body.data.map((e: { action: string }) => e.action).sort()).toEqual(['CREATED', 'DELETED', 'UPDATED']);
  });

  it('[IT-HD-039] only ADMIN changes categories; inactive categories are hidden from other roles', async () => {
    const requester = await ctx.as('requester');
    const res = await requester.post('/api/v1/categories').send({ code: 'X1', name: 'Nope', defaultPriority: 'LOW', slaHours: 1 });
    expect(res.status).toBe(403);
    const admin = await ctx.as('admin');
    await admin.patch(`/api/v1/categories/${ctx.categoryId('PERIPHERALS')}`).send({ isActive: false });
    const visible = await requester.get('/api/v1/categories?includeInactive=true');
    expect(visible.body.data.map((c: { code: string }) => c.code)).not.toContain('PERIPHERALS');
    const all = await admin.get('/api/v1/categories?includeInactive=true');
    expect(all.body.data.map((c: { code: string }) => c.code)).toContain('PERIPHERALS');
    await admin.patch(`/api/v1/categories/${ctx.categoryId('PERIPHERALS')}`).send({ isActive: true });
  });

  it('[IT-HD-040] system parameters: admin update is validated and audited; unknown key 404; supervisor read-only', async () => {
    const admin = await ctx.as('admin');
    const res = await admin.put('/api/v1/system-parameters/MAX_OPEN_TICKETS_PER_AGENT').send({ value: '8' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ key: 'MAX_OPEN_TICKETS_PER_AGENT', value: '8', valueType: 'INTEGER', updatedByName: 'Adam Admin' });

    const invalid = await admin.put('/api/v1/system-parameters/MAX_OPEN_TICKETS_PER_AGENT').send({ value: 'lots' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details).toEqual([{ field: 'value', issue: 'Must be a whole number' }]);
    expect((await admin.put('/api/v1/system-parameters/NOT_A_PARAMETER').send({ value: '1' })).status).toBe(404);

    const supervisor = await ctx.as('supervisor');
    expect((await supervisor.get('/api/v1/system-parameters')).status).toBe(200);
    expect((await supervisor.put('/api/v1/system-parameters/AUTO_ASSIGN_ENABLED').send({ value: true })).status).toBe(403);

    const audit = await admin.get('/api/v1/audit-events?entityType=SYSTEM_PARAMETER&entityId=MAX_OPEN_TICKETS_PER_AGENT');
    expect(audit.body.data).toEqual([
      expect.objectContaining({ action: 'UPDATED', remarks: 'MAX_OPEN_TICKETS_PER_AGENT: 5 -> 8', actorName: 'Adam Admin' }),
    ]);
  });

  it('[IT-HD-041] audit-events API is read-only, paginated and restricted to SUPERVISOR/ADMIN', async () => {
    const supervisor = await ctx.as('supervisor');
    const res = await supervisor.get('/api/v1/audit-events?pageSize=2&sort=-createdAt');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta.total).toBeGreaterThanOrEqual(2);
    expect((await (await ctx.as('requester')).get('/api/v1/audit-events')).status).toBe(403);
    expect((await supervisor.post('/api/v1/audit-events').send({})).status).toBe(404);
    expect((await supervisor.get('/api/v1/audit-events?entityType=INVOICE')).status).toBe(400);
  });
});
