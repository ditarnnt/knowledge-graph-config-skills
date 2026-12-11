import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/testApp';

const transition = (id: number, toStatus: string, remarks?: string) => ({
  url: `/api/v1/tickets/${id}/transitions`,
  body: remarks === undefined ? { toStatus } : { toStatus, remarks },
});

describe('Ticket workflow, assignment and "get next" (/api/v1/tickets/...)', () => {
  let ctx: TestContext;
  beforeEach(async () => {
    ctx = await createTestContext();
  });
  afterEach(() => ctx.cleanup());

  it('[IT-HD-016] happy path: create → get next → IN_PROGRESS → ON_HOLD → IN_PROGRESS → RESOLVED → CLOSED with full audit trail', async () => {
    const ticket = await ctx.createTicket();
    const agent = await ctx.as('agent');
    const requester = await ctx.as('requester');

    const next = await agent.post('/api/v1/tickets/next');
    expect(next.status).toBe(200);
    expect(next.body.data).toMatchObject({ claimed: true, ticket: { id: ticket.id, status: 'ASSIGNED', assigneeName: 'Andi Agent' } });

    const steps: Array<[string, string | undefined]> = [
      ['IN_PROGRESS', undefined],
      ['ON_HOLD', 'Waiting for a replacement part'],
      ['IN_PROGRESS', undefined],
      ['RESOLVED', 'Replaced the cable'],
    ];
    for (const [to, remarks] of steps) {
      ctx.clock.advanceHours(1);
      const t = transition(ticket.id, to, remarks);
      const res = await agent.post(t.url).send(t.body);
      expect(res.status, to).toBe(200);
      expect(res.body.data.status).toBe(to);
    }
    const close = transition(ticket.id, 'CLOSED');
    const closed = await requester.post(close.url).send(close.body);
    expect(closed.status).toBe(200);
    expect(closed.body.data).toMatchObject({ status: 'CLOSED', allowedTransitions: [] });
    expect(closed.body.data.resolvedAt).not.toBeNull();
    expect(closed.body.data.closedAt).not.toBeNull();

    const history = await requester.get(`/api/v1/tickets/${ticket.id}/history`);
    expect(history.body.data.map((e: { action: string; toStatus: string | null }) => `${e.action}:${e.toStatus}`)).toEqual([
      'CREATED:NEW',
      'ASSIGNED:ASSIGNED',
      'STATUS_CHANGED:IN_PROGRESS',
      'STATUS_CHANGED:ON_HOLD',
      'STATUS_CHANGED:IN_PROGRESS',
      'STATUS_CHANGED:RESOLVED',
      'STATUS_CHANGED:CLOSED',
    ]);
    expect(history.body.data[3].remarks).toBe('Waiting for a replacement part');
  });

  it('[IT-HD-017] get next: claims the highest-priority oldest NEW ticket, but serves tickets already waiting for the agent first', async () => {
    const low = await ctx.createTicket({ title: 'Low priority older', priority: 'LOW' });
    ctx.clock.advanceHours(1);
    const critical = await ctx.createTicket({ title: 'Critical newer one', priority: 'CRITICAL' });
    const agent = await ctx.as('agent');

    const first = await agent.post('/api/v1/tickets/next');
    expect(first.body.data).toMatchObject({ claimed: true, ticket: { id: critical.id } });
    // not started yet -> the same ticket is served again, nothing new is claimed
    const again = await agent.post('/api/v1/tickets/next');
    expect(again.body.data).toMatchObject({ claimed: false, ticket: { id: critical.id } });

    await agent.post(`/api/v1/tickets/${critical.id}/transitions`).send({ toStatus: 'IN_PROGRESS' });
    const second = await agent.post('/api/v1/tickets/next');
    expect(second.body.data).toMatchObject({ claimed: true, ticket: { id: low.id } });
  });

  it('[IT-HD-018] get next returns { ticket: null } when the queue is empty; only AGENT may call it', async () => {
    const res = await (await ctx.as('agent')).post('/api/v1/tickets/next');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ ticket: null, claimed: false });
    expect((await (await ctx.as('supervisor')).post('/api/v1/tickets/next')).status).toBe(403);
  });

  it('[IT-HD-019] get next respects MAX_OPEN_TICKETS_PER_AGENT and returns 409 CONFLICT when the limit is reached', async () => {
    await (await ctx.as('admin')).put('/api/v1/system-parameters/MAX_OPEN_TICKETS_PER_AGENT').send({ value: 1 });
    const t1 = await ctx.createTicket({ title: 'First ticket in queue' });
    await ctx.createTicket({ title: 'Second ticket in queue' });
    const agent = await ctx.as('agent');
    await agent.post('/api/v1/tickets/next');
    await agent.post(`/api/v1/tickets/${t1.id}/transitions`).send({ toStatus: 'IN_PROGRESS' });

    const res = await agent.post('/api/v1/tickets/next');
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
      message: 'You already have 1 open tickets (limit 1)',
      details: [{ field: 'MAX_OPEN_TICKETS_PER_AGENT', issue: 'Limit reached' }],
    });
  });

  it('[IT-HD-020] illegal transition returns 409 INVALID_STATE_TRANSITION (ASSIGNED → RESOLVED)', async () => {
    const ticket = await ctx.createTicket();
    const agent = await ctx.as('agent');
    await agent.post('/api/v1/tickets/next');
    const res = await agent.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'RESOLVED', remarks: 'Done' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
    expect(res.body.error.message).toBe('Transition ASSIGNED -> RESOLVED is not allowed');
  });

  it('[IT-HD-021] transitions that require remarks fail with 400 VALIDATION_ERROR on "remarks" when missing', async () => {
    const ticket = await ctx.createTicket();
    const agent = await ctx.as('agent');
    await agent.post('/api/v1/tickets/next');
    await agent.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'IN_PROGRESS' });
    const res = await agent.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'ON_HOLD', remarks: '  ' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ field: 'remarks', issue: 'Required' }] });
  });

  it('[IT-HD-022] supervisor reject: without remarks 400, with remarks 200 REJECTED, rejecting again 409', async () => {
    const ticket = await ctx.createTicket();
    const supervisor = await ctx.as('supervisor');
    const noRemarks = await supervisor.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'REJECTED' });
    expect(noRemarks.status).toBe(400);
    const ok = await supervisor.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'REJECTED', remarks: 'Duplicate of HD-000001' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe('REJECTED');
    const again = await supervisor.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'REJECTED', remarks: 'Again' });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVALID_STATE_TRANSITION');
    // requester cannot reject at all
    const own = await ctx.createTicket();
    const byRequester = await (await ctx.as('requester')).post(`/api/v1/tickets/${own.id}/transitions`).send({ toStatus: 'REJECTED', remarks: 'x' });
    expect(byRequester.status).toBe(409);
  });

  it('[IT-HD-023] requester reopens a RESOLVED ticket with remarks; the agent can restart it', async () => {
    const ticket = await ctx.createTicket();
    const agent = await ctx.as('agent');
    const requester = await ctx.as('requester');
    await agent.post('/api/v1/tickets/next');
    await agent.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'IN_PROGRESS' });
    await agent.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'RESOLVED', remarks: 'Fixed' });

    const noRemarks = await requester.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'REOPENED' });
    expect(noRemarks.status).toBe(400);
    const reopened = await requester.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'REOPENED', remarks: 'Still broken' });
    expect(reopened.body.data.status).toBe('REOPENED');
    // the reopened ticket is served first by "get next"
    expect((await agent.post('/api/v1/tickets/next')).body.data).toMatchObject({ claimed: false, ticket: { id: ticket.id } });
    const restarted = await agent.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'IN_PROGRESS' });
    expect(restarted.body.data.status).toBe('IN_PROGRESS');
  });

  it('[IT-HD-024] ownership: an agent cannot see or change a ticket assigned to another agent (403)', async () => {
    const ticket = await ctx.createTicket();
    await (await ctx.as('agent')).post('/api/v1/tickets/next');
    const other = await ctx.as('agent2');
    expect((await other.get(`/api/v1/tickets/${ticket.id}`)).status).toBe(403);
    const res = await other.post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'IN_PROGRESS' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('[IT-HD-025] supervisor assigns NEW → ASSIGNED, reassigns an IN_PROGRESS ticket keeping status, with validation', async () => {
    const ticket = await ctx.createTicket();
    const supervisor = await ctx.as('supervisor');
    const assigned = await supervisor.post(`/api/v1/tickets/${ticket.id}/assign`).send({ assigneeId: ctx.userId('agent') });
    expect(assigned.status).toBe(200);
    expect(assigned.body.data).toMatchObject({ status: 'ASSIGNED', assigneeName: 'Andi Agent' });

    await (await ctx.as('agent')).post(`/api/v1/tickets/${ticket.id}/transitions`).send({ toStatus: 'IN_PROGRESS' });
    const reassigned = await supervisor.post(`/api/v1/tickets/${ticket.id}/assign`).send({ assigneeId: ctx.userId('agent2'), remarks: 'Andi is on leave' });
    expect(reassigned.body.data).toMatchObject({ status: 'IN_PROGRESS', assigneeName: 'Ayu Agent' });

    const same = await supervisor.post(`/api/v1/tickets/${ticket.id}/assign`).send({ assigneeId: ctx.userId('agent2') });
    expect(same.status).toBe(409);
    const notAgent = await supervisor.post(`/api/v1/tickets/${ticket.id}/assign`).send({ assigneeId: ctx.userId('requester') });
    expect(notAgent.status).toBe(400);
    expect(notAgent.body.error.details).toEqual([{ field: 'assigneeId', issue: 'Must be an active agent' }]);
    const byAgent = await (await ctx.as('agent2')).post(`/api/v1/tickets/${ticket.id}/assign`).send({ assigneeId: ctx.userId('agent') });
    expect(byAgent.status).toBe(403);

    const history = await supervisor.get(`/api/v1/tickets/${ticket.id}/history`);
    const last = history.body.data.at(-1);
    expect(last).toMatchObject({ action: 'REASSIGNED', fromStatus: 'IN_PROGRESS', toStatus: 'IN_PROGRESS' });
    expect(last.remarks).toContain('Andi is on leave');
  });

  it('[IT-HD-026] auto-assign on create when AUTO_ASSIGN_ENABLED=true (least open tickets, round-robin)', async () => {
    const admin = await ctx.as('admin');
    expect((await admin.put('/api/v1/system-parameters/AUTO_ASSIGN_ENABLED').send({ value: true })).status).toBe(200);
    const a = await ctx.createTicket({ title: 'Auto assign first' });
    ctx.clock.advanceHours(1);
    const b = await ctx.createTicket({ title: 'Auto assign second' });
    ctx.clock.advanceHours(1);
    const c = await ctx.createTicket({ title: 'Auto assign third' });
    expect([a.status, b.status, c.status]).toEqual(['ASSIGNED', 'ASSIGNED', 'ASSIGNED']);
    expect(a.assigneeId).not.toBe(b.assigneeId);
    expect(c.assigneeId).toBe(a.assigneeId); // round-robin back to the first agent
  });

  it('[IT-HD-027] ticket detail exposes allowedTransitions and permissions for the current user', async () => {
    const ticket = await ctx.createTicket();
    const supervisorView = await (await ctx.as('supervisor')).get(`/api/v1/tickets/${ticket.id}`);
    expect(supervisorView.body.data.allowedTransitions).toEqual([{ to: 'REJECTED', requiresRemarks: true }]);
    expect(supervisorView.body.data.permissions).toEqual({ canAssign: true, canComment: true, canUpload: true });

    const requesterView = await (await ctx.as('requester')).get(`/api/v1/tickets/${ticket.id}`);
    expect(requesterView.body.data.allowedTransitions).toEqual([]);
    expect(requesterView.body.data.permissions.canAssign).toBe(false);

    const adminView = await (await ctx.as('admin')).get(`/api/v1/tickets/${ticket.id}`);
    expect(adminView.body.data.permissions).toEqual({ canAssign: false, canComment: false, canUpload: false });
  });
});
