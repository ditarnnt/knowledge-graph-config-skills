/**
 * Service-level tests with a real in-memory database (fast, no HTTP).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppError } from '../../src/common/errors';
import type { AuthUser } from '../../src/common/types';
import { createTransactionRunner } from '../../src/db/connection';
import { createTestContext, type TestContext } from '../helpers/testApp';

describe('TicketsService (in-memory DB)', () => {
  let ctx: TestContext;
  let requester: AuthUser;
  let admin: AuthUser;

  beforeEach(async () => {
    ctx = await createTestContext();
    requester = { id: ctx.userId('requester'), role: 'REQUESTER', name: 'Alice Requester' };
    admin = { id: ctx.userId('admin'), role: 'ADMIN', name: 'Adam Admin' };
  });
  afterEach(() => ctx.cleanup());

  it('[UT-HD-042] create() derives due date from the category SLA and priority from the category default', async () => {
    const network = ctx.container.repositories.categories.findByCode('NETWORK')!;
    const ticket = await ctx.container.services.tickets.create(
      { title: 'VPN keeps dropping', description: 'VPN disconnects every ten minutes.', categoryId: network.id },
      requester,
    );
    expect(ticket.priority).toBe(network.defaultPriority);
    const expectedDue = new Date(ctx.clock.now().getTime() + network.slaHours * 3_600_000).toISOString();
    expect(ticket.dueAt).toBe(expectedDue);
    expect(ticket.status).toBe('NEW');
    expect(ticket.ticketNo).toMatch(/^HD-\d{6}$/);
  });

  it('[UT-HD-043] create() auto-assigns to the least-loaded agent and audits AUTO_ASSIGNED when enabled', async () => {
    await ctx.container.services.parameters.update('AUTO_ASSIGN_ENABLED', 'true', admin);
    const first = await ctx.container.services.tickets.create(
      { title: 'Laptop fan noise', description: 'The laptop fan is very loud all day.', categoryId: ctx.categoryId('HARDWARE') },
      requester,
    );
    const second = await ctx.container.services.tickets.create(
      { title: 'Laptop hinge broken', description: 'The left hinge of the laptop is broken.', categoryId: ctx.categoryId('HARDWARE') },
      requester,
    );
    expect(first.status).toBe('ASSIGNED');
    expect(second.status).toBe('ASSIGNED');
    expect(new Set([first.assigneeId, second.assigneeId]).size).toBe(2); // spread across both agents
    const history = ctx.container.services.audit.listForEntity('TICKET', first.id);
    expect(history.map((e) => e.action)).toEqual(['CREATED', 'AUTO_ASSIGNED']);
    expect(history[1].actorId).toBeNull();
  });

  it('[UT-HD-044] rejects a reopen after REOPEN_WINDOW_DAYS with INVALID_STATE_TRANSITION', async () => {
    const { services } = ctx.container;
    const agent: AuthUser = { id: ctx.userId('agent'), role: 'AGENT', name: 'Andi Agent' };
    const ticket = await services.tickets.create(
      { title: 'Docking station dead', description: 'The docking station shows no power light.', categoryId: ctx.categoryId('HARDWARE') },
      requester,
    );
    await services.tickets.pullNext(agent);
    await services.tickets.transition(ticket.id, { toStatus: 'IN_PROGRESS' }, agent);
    await services.tickets.transition(ticket.id, { toStatus: 'RESOLVED', remarks: 'Replaced power supply.' }, agent);
    ctx.clock.advanceHours(8 * 24); // window is 7 days
    await expect(services.tickets.transition(ticket.id, { toStatus: 'REOPENED', remarks: 'Broken again' }, requester)).rejects.toMatchObject({
      code: 'INVALID_STATE_TRANSITION',
    });
  });

  it('[UT-HD-045] transaction runner rolls back every write when the unit of work throws', () => {
    const tx = createTransactionRunner(ctx.db);
    const before = ctx.container.repositories.tickets.count({});
    expect(() =>
      tx(() => {
        ctx.container.repositories.tickets.insert({
          title: 'Will be rolled back',
          description: 'This row must not survive the rollback.',
          categoryId: ctx.categoryId('HARDWARE'),
          priority: 'LOW',
          status: 'NEW',
          requesterId: requester.id,
          dueAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
        throw new AppError('CONFLICT', 409, 'boom');
      }),
    ).toThrow('boom');
    expect(ctx.container.repositories.tickets.count({})).toBe(before);
  });
});
