/**
 * Ticket business logic: creation (with SLA + optional auto-assignment), visibility and
 * ownership rules, workflow transitions, assignment, "get next ticket", export, history.
 *
 * Rules of the layer:
 *  - all writes run inside `this.transaction(...)` together with their audit rows
 *  - authorization on DATA (ownership) is enforced here; role checks per route are in *.routes.ts
 *  - status changes go through tickets.workflow.ts (`assertTransition`)
 */
import { toCsv } from '../../common/csv';
import { Errors } from '../../common/errors';
import { toPageResult } from '../../common/http';
import type { AuthUser, Clock, PageResult } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { AuditService } from '../audit/audit.service';
import { AuditActions, type AuditEvent } from '../audit/audit.types';
import type { CategoriesService } from '../categories/categories.service';
import type { ParametersService } from '../parameters/parameters.service';
import { ParameterKeys } from '../parameters/parameters.types';
import type { UsersRepository } from '../users/users.repository';
import type { TicketRecord, TicketsRepository } from './tickets.repository';
import type { AssignBody, CreateTicketBody, ExportTicketsQuery, ListTicketsQuery, TransitionBody } from './tickets.schema';
import type { AgentWorkload, PullNextResult, Ticket, TicketDetail, TicketFilter } from './tickets.types';
import {
  ACTIVE_STATUSES,
  OPEN_STATUSES,
  REASSIGNABLE_STATUSES,
  WAITING_FOR_AGENT_STATUSES,
  assertRemarks,
  assertTransition,
  getAllowedTransitions,
  isActive,
  isTerminal,
} from './tickets.workflow';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
export const MAX_EXPORT_ROWS = 5000;

/** Business reference shown to users, e.g. HD-000042. */
export function formatTicketNo(id: number): string {
  return `HD-${String(id).padStart(6, '0')}`;
}

/**
 * Auto-assignment policy: the agent with the fewest open tickets wins; ties go to the agent
 * who received a ticket least recently (round-robin), then the lowest id. Agents at or above
 * `maxOpen` are skipped. Returns null when nobody has capacity.
 */
export function selectAgentForAutoAssign(workloads: readonly AgentWorkload[], maxOpen: number): number | null {
  const candidates = workloads
    .filter((w) => w.openCount < maxOpen)
    .sort((a, b) => {
      if (a.openCount !== b.openCount) return a.openCount - b.openCount;
      const aLast = a.lastAssignedAt ?? '';
      const bLast = b.lastAssignedAt ?? '';
      if (aLast !== bLast) return aLast < bLast ? -1 : 1;
      return a.agentId - b.agentId;
    });
  return candidates[0]?.agentId ?? null;
}

export interface TicketsServiceDeps {
  tickets: TicketsRepository;
  users: UsersRepository;
  categories: CategoriesService;
  parameters: ParametersService;
  audit: AuditService;
  transaction: TransactionRunner;
  now: Clock;
}

export class TicketsService {
  constructor(private readonly deps: TicketsServiceDeps) {}

  // -------------------------------------------------------------------------
  // Queries
  // -------------------------------------------------------------------------

  async list(query: ListTicketsQuery, actor: AuthUser): Promise<PageResult<Ticket>> {
    const page = { page: query.page, pageSize: query.pageSize };
    const { items, total } = this.deps.tickets.list(this.scopedFilter(query, actor), page, query.sort);
    return toPageResult(items.map((t) => this.withComputed(t)), total, page);
  }

  async getById(id: number, actor: AuthUser): Promise<TicketDetail> {
    return this.toDetail(this.getAccessibleTicket(id, actor), actor);
  }

  async history(id: number, actor: AuthUser): Promise<AuditEvent[]> {
    this.getAccessibleTicket(id, actor);
    return this.deps.audit.listForEntity('TICKET', id);
  }

  /** CSV of the filtered list (same visibility rules as `list`). */
  async exportCsv(query: ExportTicketsQuery, actor: AuthUser): Promise<string> {
    const filter = this.scopedFilter(query, actor);
    const total = this.deps.tickets.count(filter);
    if (total > MAX_EXPORT_ROWS) {
      throw Errors.validation(`Export is limited to ${MAX_EXPORT_ROWS} rows; narrow the filters`, [
        { field: 'filters', issue: `${total} tickets match` },
      ]);
    }
    const rows = this.deps.tickets.listAll(filter, query.sort, MAX_EXPORT_ROWS).map((t) => this.withComputed(t));
    return toCsv(
      ['Ticket No', 'Title', 'Status', 'Priority', 'Category', 'Requester', 'Assignee', 'Created At', 'Due At', 'Resolved At', 'Closed At', 'Overdue'],
      rows.map((t) => [
        t.ticketNo,
        t.title,
        t.status,
        t.priority,
        t.categoryName,
        t.requesterName,
        t.assigneeName,
        t.createdAt,
        t.dueAt,
        t.resolvedAt,
        t.closedAt,
        t.isOverdue ? 'YES' : 'NO',
      ]),
    );
  }

  // -------------------------------------------------------------------------
  // Commands
  // -------------------------------------------------------------------------

  async create(input: CreateTicketBody, actor: AuthUser): Promise<TicketDetail> {
    const id = this.deps.transaction(() => {
      const category = this.deps.categories.requireActive(input.categoryId);
      const now = this.deps.now();
      const ticketId = this.deps.tickets.insert({
        title: input.title,
        description: input.description,
        categoryId: category.id,
        priority: input.priority ?? category.defaultPriority,
        status: 'NEW',
        requesterId: actor.id,
        dueAt: new Date(now.getTime() + category.slaHours * HOUR_MS).toISOString(),
        createdAt: now.toISOString(),
      });
      this.deps.tickets.setTicketNo(ticketId, formatTicketNo(ticketId));
      this.deps.audit.record({
        entityType: 'TICKET',
        entityId: ticketId,
        action: AuditActions.CREATED,
        toStatus: 'NEW',
        actorId: actor.id,
      });
      if (this.deps.parameters.getBoolean(ParameterKeys.AUTO_ASSIGN_ENABLED)) {
        this.autoAssign(ticketId);
      }
      return ticketId;
    });
    return this.toDetail(this.getOrThrow(id), actor);
  }

  async transition(id: number, body: TransitionBody, actor: AuthUser): Promise<TicketDetail> {
    this.deps.transaction(() => {
      const ticket = this.getAccessibleTicket(id, actor);
      this.assertOwnsForWorkflow(ticket, actor);
      const rule = assertTransition(ticket.status, body.toStatus, actor.role);
      assertRemarks(rule, ticket.status, body.remarks);
      const now = this.deps.now();

      if (body.toStatus === 'REOPENED') this.assertWithinReopenWindow(ticket, now);

      this.deps.tickets.updateStatus(id, {
        status: body.toStatus,
        updatedAt: now.toISOString(),
        resolvedAt: body.toStatus === 'RESOLVED' ? now.toISOString() : undefined,
        closedAt: isTerminal(body.toStatus) ? now.toISOString() : undefined,
      });
      this.deps.audit.record({
        entityType: 'TICKET',
        entityId: id,
        action: AuditActions.STATUS_CHANGED,
        fromStatus: ticket.status,
        toStatus: body.toStatus,
        actorId: actor.id,
        remarks: body.remarks || null,
      });
    });
    return this.toDetail(this.getOrThrow(id), actor);
  }

  /** Supervisor assigns a NEW ticket or moves an open ticket to another agent. */
  async assign(id: number, body: AssignBody, actor: AuthUser): Promise<TicketDetail> {
    this.deps.transaction(() => {
      const ticket = this.getOrThrow(id);
      const agent = this.deps.users.findById(body.assigneeId);
      if (!agent || agent.role !== 'AGENT' || !agent.isActive) {
        throw Errors.validation('Invalid assignee', [{ field: 'assigneeId', issue: 'Must be an active agent' }]);
      }
      const now = this.deps.now().toISOString();

      if (ticket.status === 'NEW') {
        assertTransition('NEW', 'ASSIGNED', actor.role);
        this.deps.tickets.updateAssignment(id, { assigneeId: agent.id, status: 'ASSIGNED', assignedAt: now });
        this.deps.audit.record({
          entityType: 'TICKET',
          entityId: id,
          action: AuditActions.ASSIGNED,
          fromStatus: 'NEW',
          toStatus: 'ASSIGNED',
          actorId: actor.id,
          remarks: this.joinRemarks(`Assigned to ${agent.fullName}`, body.remarks),
        });
        return;
      }

      if (!REASSIGNABLE_STATUSES.includes(ticket.status)) {
        throw Errors.invalidTransition(`A ticket in status ${ticket.status} cannot be assigned`);
      }
      if (ticket.assigneeId === agent.id) {
        throw Errors.conflict('Ticket is already assigned to this agent', [{ field: 'assigneeId', issue: 'Unchanged' }]);
      }
      this.deps.tickets.updateAssignment(id, { assigneeId: agent.id, status: ticket.status, assignedAt: now });
      this.deps.audit.record({
        entityType: 'TICKET',
        entityId: id,
        action: AuditActions.REASSIGNED,
        fromStatus: ticket.status,
        toStatus: ticket.status,
        actorId: actor.id,
        remarks: this.joinRemarks(`Reassigned from ${ticket.assigneeName ?? 'nobody'} to ${agent.fullName}`, body.remarks),
      });
    });
    return this.toDetail(this.getOrThrow(id), actor);
  }

  /**
   * "Get next ticket" for an agent:
   *  1. a ticket already assigned to the agent that is waiting to be started (highest priority, oldest), else
   *  2. claim the highest-priority, oldest unassigned NEW ticket - only if the agent is below
   *     MAX_OPEN_TICKETS_PER_AGENT (otherwise CONFLICT), else
   *  3. `{ ticket: null }` when the queue is empty.
   */
  async pullNext(actor: AuthUser): Promise<PullNextResult> {
    const outcome = this.deps.transaction((): { id: number; claimed: boolean } | null => {
      const waiting = this.deps.tickets.findNextAssignedTo(actor.id, WAITING_FOR_AGENT_STATUSES);
      if (waiting) return { id: waiting.id, claimed: false };

      const maxOpen = this.deps.parameters.getInteger(ParameterKeys.MAX_OPEN_TICKETS_PER_AGENT);
      const openCount = this.deps.tickets.countByAssigneeAndStatus(actor.id, OPEN_STATUSES);
      if (openCount >= maxOpen) {
        throw Errors.conflict(`You already have ${openCount} open tickets (limit ${maxOpen})`, [
          { field: ParameterKeys.MAX_OPEN_TICKETS_PER_AGENT, issue: 'Limit reached' },
        ]);
      }

      const next = this.deps.tickets.findNextUnassigned('NEW');
      if (!next) return null;
      assertTransition('NEW', 'ASSIGNED', actor.role);
      this.deps.tickets.updateAssignment(next.id, { assigneeId: actor.id, status: 'ASSIGNED', assignedAt: this.deps.now().toISOString() });
      this.deps.audit.record({
        entityType: 'TICKET',
        entityId: next.id,
        action: AuditActions.ASSIGNED,
        fromStatus: 'NEW',
        toStatus: 'ASSIGNED',
        actorId: actor.id,
        remarks: 'Claimed via "Get next ticket"',
      });
      return { id: next.id, claimed: true };
    });
    if (!outcome) return { ticket: null, claimed: false };
    return { ticket: this.toDetail(this.getOrThrow(outcome.id), actor), claimed: outcome.claimed };
  }

  // -------------------------------------------------------------------------
  // Access rules (also used by the comments and attachments services)
  // -------------------------------------------------------------------------

  /**
   * Returns the ticket if the actor may see it:
   *  REQUESTER -> own tickets, AGENT -> tickets assigned to them, SUPERVISOR/ADMIN -> all.
   */
  getAccessibleTicket(id: number, actor: AuthUser): TicketRecord {
    const ticket = this.getOrThrow(id);
    if (!this.canView(ticket, actor)) throw Errors.forbidden('You do not have access to this ticket');
    return ticket;
  }

  /** Comments / attachments may be added by participants while the ticket is not closed. */
  assertCanContribute(ticket: TicketRecord, actor: AuthUser): void {
    if (actor.role === 'ADMIN') throw Errors.forbidden('Administrators have read-only access to tickets');
    if (isTerminal(ticket.status)) throw Errors.conflict(`Ticket is ${ticket.status} and can no longer be changed`);
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  private autoAssign(ticketId: number): void {
    const maxOpen = this.deps.parameters.getInteger(ParameterKeys.MAX_OPEN_TICKETS_PER_AGENT);
    const agentId = selectAgentForAutoAssign(this.deps.tickets.workloadsByRole('AGENT', OPEN_STATUSES), maxOpen);
    if (agentId === null) return; // nobody has capacity: stays NEW for a supervisor / get-next
    assertTransition('NEW', 'ASSIGNED', 'SYSTEM');
    const agent = this.deps.users.findById(agentId);
    this.deps.tickets.updateAssignment(ticketId, { assigneeId: agentId, status: 'ASSIGNED', assignedAt: this.deps.now().toISOString() });
    this.deps.audit.record({
      entityType: 'TICKET',
      entityId: ticketId,
      action: AuditActions.AUTO_ASSIGNED,
      fromStatus: 'NEW',
      toStatus: 'ASSIGNED',
      actorId: null,
      remarks: `Auto-assigned to ${agent?.fullName ?? `agent ${agentId}`} (fewest open tickets)`,
    });
  }

  private canView(ticket: TicketRecord, actor: AuthUser): boolean {
    switch (actor.role) {
      case 'REQUESTER':
        return ticket.requesterId === actor.id;
      case 'AGENT':
        return ticket.assigneeId === actor.id;
      case 'SUPERVISOR':
      case 'ADMIN':
        return true;
      default:
        return false;
    }
  }

  /** Agents may only move their own tickets; requesters only their own requests. */
  private assertOwnsForWorkflow(ticket: TicketRecord, actor: AuthUser): void {
    if (actor.role === 'AGENT' && ticket.assigneeId !== actor.id) {
      throw Errors.forbidden('Only the assigned agent can change this ticket');
    }
    if (actor.role === 'REQUESTER' && ticket.requesterId !== actor.id) {
      throw Errors.forbidden('Only the requester can change this ticket');
    }
  }

  private assertWithinReopenWindow(ticket: TicketRecord, now: Date): void {
    const days = this.deps.parameters.getInteger(ParameterKeys.REOPEN_WINDOW_DAYS);
    const resolvedAt = ticket.resolvedAt ? new Date(ticket.resolvedAt).getTime() : now.getTime();
    if (now.getTime() - resolvedAt > days * DAY_MS) {
      throw Errors.invalidTransition(`The reopen window of ${days} day(s) after resolution has expired`);
    }
  }

  /** Applies role-based visibility on top of the caller's filters. */
  private scopedFilter(query: ExportTicketsQuery, actor: AuthUser): TicketFilter {
    const filter: TicketFilter = {
      statuses: query.status,
      priorities: query.priority,
      categoryId: query.categoryId,
      assigneeId: query.assigneeId,
      requesterId: query.requesterId,
      unassigned: query.unassigned,
      q: query.q,
      ...(query.overdue ? { overdueBefore: this.deps.now().toISOString(), activeStatuses: ACTIVE_STATUSES } : {}),
    };
    if (actor.role === 'REQUESTER') filter.requesterId = actor.id;
    if (actor.role === 'AGENT') {
      filter.assigneeId = actor.id;
      filter.unassigned = undefined;
    }
    return filter;
  }

  private withComputed(ticket: TicketRecord): Ticket {
    return { ...ticket, isOverdue: isActive(ticket.status) && ticket.dueAt < this.deps.now().toISOString() };
  }

  private toDetail(ticket: TicketRecord, actor: AuthUser): TicketDetail {
    const owns =
      actor.role === 'SUPERVISOR' ||
      (actor.role === 'AGENT' && ticket.assigneeId === actor.id) ||
      (actor.role === 'REQUESTER' && ticket.requesterId === actor.id);
    const allowedTransitions = owns
      ? getAllowedTransitions(ticket.status, actor.role)
          .filter((rule) => rule.to !== 'ASSIGNED') // assignment uses its own endpoint
          .map((rule) => ({ to: rule.to, requiresRemarks: rule.requiresRemarks }))
      : [];
    const contributable = actor.role !== 'ADMIN' && !isTerminal(ticket.status);
    return {
      ...this.withComputed(ticket),
      allowedTransitions,
      permissions: {
        canAssign: actor.role === 'SUPERVISOR' && (ticket.status === 'NEW' || REASSIGNABLE_STATUSES.includes(ticket.status)),
        canComment: contributable,
        canUpload: contributable,
      },
    };
  }

  private getOrThrow(id: number): TicketRecord {
    const ticket = this.deps.tickets.findById(id);
    if (!ticket) throw Errors.notFound('Ticket', id);
    return ticket;
  }

  private joinRemarks(systemText: string, userRemarks?: string): string {
    return userRemarks ? `${systemText}. ${userRemarks}` : systemText;
  }
}

