import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/testApp';

describe('Supervisor features: dashboard, CSV export, user directory', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext({ withDemoTickets: true });
  });
  afterAll(() => ctx.cleanup());

  it('[IT-HD-035] dashboard summary returns zero-filled counts by status, counts by category, overdue and agent workload', async () => {
    const res = await (await ctx.as('supervisor')).get('/api/v1/dashboard/summary');
    expect(res.status).toBe(200);
    const { totals, byStatus, byCategory, agentWorkload } = res.body.data;
    expect(byStatus.map((s: { status: string }) => s.status)).toEqual([
      'NEW', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'RESOLVED', 'CLOSED', 'REJECTED', 'REOPENED',
    ]);
    const sum = byStatus.reduce((acc: number, s: { count: number }) => acc + s.count, 0);
    expect(totals.all).toBe(sum);
    expect(totals.all).toBe(12); // synthetic demo tickets
    expect(byStatus.find((s: { status: string }) => s.status === 'NEW').count).toBe(totals.unassigned);
    expect(byCategory.reduce((acc: number, c: { total: number }) => acc + c.total, 0)).toBe(totals.all);
    expect(totals.overdue).toBeGreaterThan(0);
    expect(agentWorkload.map((a: { agentName: string }) => a.agentName)).toEqual(['Andi Agent', 'Ayu Agent']);
    expect((await (await ctx.as('requester')).get('/api/v1/dashboard/summary')).status).toBe(403);
  });

  it('[IT-HD-036] CSV export honours filters, returns text/csv with a header row; requesters and agents get 403', async () => {
    const res = await (await ctx.as('supervisor')).get('/api/v1/tickets/export?status=NEW&sort=-priority');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="tickets-\d{4}-\d{2}-\d{2}\.csv"/);
    const lines = res.text.trim().split('\r\n');
    expect(lines[0]).toBe('Ticket No,Title,Status,Priority,Category,Requester,Assignee,Created At,Due At,Resolved At,Closed At,Overdue');
    const list = await (await ctx.as('supervisor')).get('/api/v1/tickets?status=NEW&pageSize=100');
    expect(lines.length - 1).toBe(list.body.meta.total);
    expect(lines.slice(1).every((l) => l.split(',')[2] === 'NEW')).toBe(true);

    expect((await (await ctx.as('requester')).get('/api/v1/tickets/export')).status).toBe(403);
    expect((await (await ctx.as('agent')).get('/api/v1/tickets/export')).status).toBe(403);
  });

  it('[IT-HD-037] user directory: supervisor lists agents (no password hashes); requester is forbidden', async () => {
    const res = await (await ctx.as('supervisor')).get('/api/v1/users?role=AGENT');
    expect(res.status).toBe(200);
    expect(res.body.meta).toMatchObject({ page: 1, pageSize: 20, total: 2 });
    expect(res.body.data.map((u: { fullName: string }) => u.fullName)).toEqual(['Andi Agent', 'Ayu Agent']);
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    expect((await (await ctx.as('requester')).get('/api/v1/users')).status).toBe(403);
  });
});
