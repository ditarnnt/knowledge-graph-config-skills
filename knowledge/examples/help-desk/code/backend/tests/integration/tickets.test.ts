import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/testApp';

describe('Tickets - create, list, view (/api/v1/tickets)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext({ withDemoTickets: true });
  });
  afterAll(() => ctx.cleanup());

  it('[IT-HD-008] requester creates a ticket: 201, status NEW, ticket number, SLA due date and CREATED audit row', async () => {
    const client = await ctx.as('requester');
    const res = await client.post('/api/v1/tickets').send({
      title: '  Laptop will not boot  ',
      description: 'The laptop shows a black screen after the logo appears.',
      categoryId: ctx.categoryId('HARDWARE'),
      priority: 'HIGH',
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      title: 'Laptop will not boot',
      status: 'NEW',
      priority: 'HIGH',
      categoryName: 'Hardware',
      requesterName: 'Alice Requester',
      assigneeId: null,
      isOverdue: false,
    });
    expect(res.body.data.ticketNo).toMatch(/^HD-\d{6}$/);
    expect(new Date(res.body.data.dueAt).getTime() - new Date(res.body.data.createdAt).getTime()).toBe(24 * 3_600_000);

    const history = await client.get(`/api/v1/tickets/${res.body.data.id}/history`);
    expect(history.body.data).toEqual([expect.objectContaining({ action: 'CREATED', toStatus: 'NEW', actorName: 'Alice Requester' })]);
  });

  it('[IT-HD-009] rejects invalid input with VALIDATION_ERROR details per field (title 5-120, description 10-2000, category)', async () => {
    const client = await ctx.as('requester');
    const res = await client.post('/api/v1/tickets').send({ title: 'abc', description: 'short', priority: 'URGENT' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((d: { field: string }) => d.field).sort();
    expect(fields).toEqual(['categoryId', 'description', 'priority', 'title']);
    expect(res.body.error.details).toContainEqual({ field: 'title', issue: 'Must be at least 5 characters' });

    const tooLong = await client.post('/api/v1/tickets').send({ title: 'x'.repeat(121), description: 'y'.repeat(2001), categoryId: 1 });
    expect(tooLong.body.error.details).toEqual(
      expect.arrayContaining([
        { field: 'title', issue: 'Must be at most 120 characters' },
        { field: 'description', issue: 'Must be at most 2000 characters' },
      ]),
    );
  });

  it('[IT-HD-010] rejects an unknown or inactive category with VALIDATION_ERROR on categoryId', async () => {
    const admin = await ctx.as('admin');
    await admin.patch(`/api/v1/categories/${ctx.categoryId('PERIPHERALS')}`).send({ isActive: false });
    const client = await ctx.as('requester');
    for (const categoryId of [9999, ctx.categoryId('PERIPHERALS')]) {
      const res = await client.post('/api/v1/tickets').send({ title: 'Mouse broken', description: 'Mouse wheel does not scroll.', categoryId });
      expect(res.status).toBe(400);
      expect(res.body.error.details).toEqual([{ field: 'categoryId', issue: 'Unknown or inactive category' }]);
    }
    await admin.patch(`/api/v1/categories/${ctx.categoryId('PERIPHERALS')}`).send({ isActive: true });
  });

  it('[IT-HD-011] only REQUESTER may create tickets (others get 403 FORBIDDEN)', async () => {
    for (const user of ['agent', 'supervisor', 'admin'] as const) {
      const res = await (await ctx.as(user)).post('/api/v1/tickets').send({
        title: 'Should not work',
        description: 'Only requesters raise tickets.',
        categoryId: ctx.categoryId('HARDWARE'),
      });
      expect(res.status, user).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('[IT-HD-012] "My tickets": a requester only sees own tickets, with page meta in the envelope', async () => {
    const res = await (await ctx.as('requester')).get('/api/v1/tickets?pageSize=3&page=1');
    expect(res.status).toBe(200);
    expect(res.body.meta).toMatchObject({ page: 1, pageSize: 3 });
    expect(res.body.meta.total).toBeGreaterThan(3);
    expect(res.body.data).toHaveLength(3);
    const all = await (await ctx.as('requester')).get('/api/v1/tickets?pageSize=100');
    expect(all.body.data.every((t: { requesterName: string }) => t.requesterName === 'Alice Requester')).toBe(true);
    // trying to widen the scope via filters is ignored
    const widened = await (await ctx.as('requester')).get(`/api/v1/tickets?requesterId=${ctx.userId('requester2')}`);
    expect(widened.body.data.every((t: { requesterName: string }) => t.requesterName === 'Alice Requester')).toBe(true);
  });

  it("[IT-HD-013] a requester cannot open another requester's ticket (403) and unknown ids give 404", async () => {
    const other = await ctx.createTicket({}, 'requester2');
    const res = await (await ctx.as('requester')).get(`/api/v1/tickets/${other.id}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    const missing = await (await ctx.as('supervisor')).get('/api/v1/tickets/999999');
    expect(missing.status).toBe(404);
    expect(missing.body.error).toEqual({ code: 'NOT_FOUND', message: 'Ticket 999999 not found' });
  });

  it('[IT-HD-014] supervisor search/filter/sort: status list, priority, category, q and sort=-priority', async () => {
    const client = await ctx.as('supervisor');
    const byStatus = await client.get('/api/v1/tickets?status=NEW,REJECTED&pageSize=100');
    expect(byStatus.status).toBe(200);
    expect(byStatus.body.data.every((t: { status: string }) => ['NEW', 'REJECTED'].includes(t.status))).toBe(true);

    const search = await client.get('/api/v1/tickets?q=vpn');
    expect(search.body.data.length).toBeGreaterThan(0);
    expect(search.body.data.every((t: { title: string; description: string }) => /vpn/i.test(t.title + t.description))).toBe(true);

    const sorted = await client.get('/api/v1/tickets?sort=-priority&pageSize=100');
    const ranks = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 } as Record<string, number>;
    const values = sorted.body.data.map((t: { priority: string }) => ranks[t.priority]);
    expect(values).toEqual([...values].sort((a, b) => b - a));

    const filtered = await client.get(`/api/v1/tickets?priority=CRITICAL&categoryId=${ctx.categoryId('NETWORK')}`);
    expect(filtered.body.data.every((t: { priority: string; categoryName: string }) => t.priority === 'CRITICAL' && t.categoryName === 'Network & VPN')).toBe(true);

    const unassigned = await client.get('/api/v1/tickets?unassigned=true&pageSize=100');
    expect(unassigned.body.data.every((t: { assigneeId: number | null }) => t.assigneeId === null)).toBe(true);
  });

  it('[IT-HD-015] rejects invalid list parameters: pageSize > 100, unknown sort field, unknown status', async () => {
    const client = await ctx.as('supervisor');
    for (const qs of ['pageSize=101', 'sort=password', 'status=DONE', 'page=0']) {
      const res = await client.get(`/api/v1/tickets?${qs}`);
      expect(res.status, qs).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('[IT-HD-043] overdue filter returns only active tickets past their SLA due date', async () => {
    const res = await (await ctx.as('supervisor')).get('/api/v1/tickets?overdue=true&pageSize=100');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.every((t: { isOverdue: boolean }) => t.isOverdue)).toBe(true);
  });
});
