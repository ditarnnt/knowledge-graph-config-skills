/**
 * SQL for tickets. Repositories translate between rows (snake_case) and domain objects
 * (camelCase) and contain NO business rules: which statuses count as "open", who may see
 * what, etc. are decided by the service and passed in as parameters.
 */
import type { SQLInputValue } from 'node:sqlite';
import { offsetOf } from '../../common/http';
import type { PageRequest, Priority, Role, SortSpec } from '../../common/types';
import type { Database } from '../../db/connection';
import { inList, likePattern } from '../../db/sql';
import type {
  AgentWorkload,
  AssignmentChange,
  NewTicketRecord,
  StatusChange,
  Ticket,
  TicketFilter,
  TicketSortField,
  TicketStatus,
} from './tickets.types';

interface TicketRow {
  id: number;
  ticket_no: string | null;
  title: string;
  description: string;
  category_id: number;
  category_name: string;
  priority: Priority;
  status: TicketStatus;
  requester_id: number;
  requester_name: string;
  assignee_id: number | null;
  assignee_name: string | null;
  due_at: string;
  assigned_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type TicketRecord = Omit<Ticket, 'isOverdue'>;

const SELECT_TICKETS = `
  SELECT t.id, t.ticket_no, t.title, t.description, t.category_id, c.name AS category_name,
         t.priority, t.status, t.requester_id, r.full_name AS requester_name,
         t.assignee_id, a.full_name AS assignee_name, t.due_at, t.assigned_at,
         t.resolved_at, t.closed_at, t.created_at, t.updated_at
    FROM tickets t
    JOIN categories c ON c.id = t.category_id
    JOIN users r ON r.id = t.requester_id
    LEFT JOIN users a ON a.id = t.assignee_id`;

/** Numeric rank so ORDER BY priority sorts LOW < MEDIUM < HIGH < CRITICAL. */
const PRIORITY_RANK = `CASE t.priority WHEN 'CRITICAL' THEN 4 WHEN 'HIGH' THEN 3 WHEN 'MEDIUM' THEN 2 ELSE 1 END`;

/** Allow-listed ORDER BY expressions - sort input never reaches SQL as raw text. */
const SORT_COLUMNS: Record<TicketSortField, string> = {
  createdAt: 't.created_at',
  updatedAt: 't.updated_at',
  dueAt: 't.due_at',
  priority: PRIORITY_RANK,
  status: 't.status',
  ticketNo: 't.id',
  title: 'lower(t.title)',
};

const toTicketRecord = (r: TicketRow): TicketRecord => ({
  id: r.id,
  ticketNo: r.ticket_no ?? '',
  title: r.title,
  description: r.description,
  categoryId: r.category_id,
  categoryName: r.category_name,
  priority: r.priority,
  status: r.status,
  requesterId: r.requester_id,
  requesterName: r.requester_name,
  assigneeId: r.assignee_id,
  assigneeName: r.assignee_name,
  dueAt: r.due_at,
  assignedAt: r.assigned_at,
  resolvedAt: r.resolved_at,
  closedAt: r.closed_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

function buildWhere(filter: TicketFilter): { sql: string; params: Record<string, SQLInputValue> } {
  const where: string[] = [];
  const params: Record<string, SQLInputValue> = {};

  if (filter.requesterId !== undefined) {
    where.push('t.requester_id = :requesterId');
    params.requesterId = filter.requesterId;
  }
  if (filter.assigneeId !== undefined) {
    where.push('t.assignee_id = :assigneeId');
    params.assigneeId = filter.assigneeId;
  }
  if (filter.unassigned === true) where.push('t.assignee_id IS NULL');
  if (filter.unassigned === false) where.push('t.assignee_id IS NOT NULL');
  if (filter.statuses && filter.statuses.length > 0) {
    const list = inList('status', filter.statuses);
    where.push(`t.status IN (${list.sql})`);
    Object.assign(params, list.params);
  }
  if (filter.priorities && filter.priorities.length > 0) {
    const list = inList('priority', filter.priorities);
    where.push(`t.priority IN (${list.sql})`);
    Object.assign(params, list.params);
  }
  if (filter.categoryId !== undefined) {
    where.push('t.category_id = :categoryId');
    params.categoryId = filter.categoryId;
  }
  if (filter.q) {
    where.push(
      "(lower(t.title) LIKE :q ESCAPE '\\' OR lower(t.description) LIKE :q ESCAPE '\\' OR lower(t.ticket_no) LIKE :q ESCAPE '\\')",
    );
    params.q = likePattern(filter.q);
  }
  if (filter.overdueBefore && filter.activeStatuses && filter.activeStatuses.length > 0) {
    const list = inList('active', filter.activeStatuses);
    where.push(`t.due_at < :overdueBefore AND t.status IN (${list.sql})`);
    params.overdueBefore = filter.overdueBefore;
    Object.assign(params, list.params);
  }
  return { sql: where.length > 0 ? `WHERE ${where.join(' AND ')}` : '', params };
}

function orderBy(sort: SortSpec<TicketSortField>): string {
  const dir = sort.direction === 'desc' ? 'DESC' : 'ASC';
  return `ORDER BY ${SORT_COLUMNS[sort.field]} ${dir}, t.id ${dir}`;
}

export class TicketsRepository {
  constructor(private readonly db: Database) {}

  findById(id: number): TicketRecord | undefined {
    const row = this.db.prepare(`${SELECT_TICKETS} WHERE t.id = :id`).get({ id }) as TicketRow | undefined;
    return row ? toTicketRecord(row) : undefined;
  }

  list(filter: TicketFilter, page: PageRequest, sort: SortSpec<TicketSortField>): { items: TicketRecord[]; total: number } {
    const where = buildWhere(filter);
    const total = this.count(filter);
    const rows = this.db
      .prepare(`${SELECT_TICKETS} ${where.sql} ${orderBy(sort)} LIMIT :limit OFFSET :offset`)
      .all({ ...where.params, limit: page.pageSize, offset: offsetOf(page) }) as unknown as TicketRow[];
    return { items: rows.map(toTicketRecord), total };
  }

  /** Unpaginated variant for exports; `limit` is a safety cap. */
  listAll(filter: TicketFilter, sort: SortSpec<TicketSortField>, limit: number): TicketRecord[] {
    const where = buildWhere(filter);
    const rows = this.db
      .prepare(`${SELECT_TICKETS} ${where.sql} ${orderBy(sort)} LIMIT :limit`)
      .all({ ...where.params, limit }) as unknown as TicketRow[];
    return rows.map(toTicketRecord);
  }

  count(filter: TicketFilter): number {
    const where = buildWhere(filter);
    return (this.db.prepare(`SELECT COUNT(*) AS total FROM tickets t ${where.sql}`).get(where.params) as { total: number }).total;
  }

  insert(ticket: NewTicketRecord): number {
    const result = this.db
      .prepare(
        `INSERT INTO tickets (title, description, category_id, priority, status, requester_id, due_at, created_at, updated_at)
         VALUES (:title, :description, :categoryId, :priority, :status, :requesterId, :dueAt, :createdAt, :createdAt)`,
      )
      .run({ ...ticket });
    return Number(result.lastInsertRowid);
  }

  setTicketNo(id: number, ticketNo: string): void {
    this.db.prepare('UPDATE tickets SET ticket_no = :ticketNo WHERE id = :id').run({ id, ticketNo });
  }

  updateStatus(id: number, change: StatusChange): void {
    this.db
      .prepare(
        `UPDATE tickets
            SET status = :status,
                updated_at = :updatedAt,
                resolved_at = COALESCE(:resolvedAt, resolved_at),
                closed_at = COALESCE(:closedAt, closed_at)
          WHERE id = :id`,
      )
      .run({ id, status: change.status, updatedAt: change.updatedAt, resolvedAt: change.resolvedAt ?? null, closedAt: change.closedAt ?? null });
  }

  updateAssignment(id: number, change: AssignmentChange): void {
    this.db
      .prepare(
        `UPDATE tickets
            SET assignee_id = :assigneeId, status = :status, assigned_at = :assignedAt, updated_at = :assignedAt
          WHERE id = :id`,
      )
      .run({ id, ...change });
  }

  countByAssigneeAndStatus(assigneeId: number, statuses: readonly TicketStatus[]): number {
    const list = inList('status', statuses);
    return (
      this.db
        .prepare(`SELECT COUNT(*) AS total FROM tickets WHERE assignee_id = :assigneeId AND status IN (${list.sql})`)
        .get({ assigneeId, ...list.params }) as { total: number }
    ).total;
  }

  /** Highest priority first, then oldest, among unassigned tickets in the given status. */
  findNextUnassigned(status: TicketStatus): TicketRecord | undefined {
    const row = this.db
      .prepare(`${SELECT_TICKETS} WHERE t.status = :status AND t.assignee_id IS NULL ORDER BY ${PRIORITY_RANK} DESC, t.created_at ASC, t.id ASC LIMIT 1`)
      .get({ status }) as TicketRow | undefined;
    return row ? toTicketRecord(row) : undefined;
  }

  /** Highest priority first, then oldest, among tickets assigned to the agent in the given statuses. */
  findNextAssignedTo(assigneeId: number, statuses: readonly TicketStatus[]): TicketRecord | undefined {
    const list = inList('status', statuses);
    const row = this.db
      .prepare(
        `${SELECT_TICKETS} WHERE t.assignee_id = :assigneeId AND t.status IN (${list.sql})
          ORDER BY ${PRIORITY_RANK} DESC, t.created_at ASC, t.id ASC LIMIT 1`,
      )
      .get({ assigneeId, ...list.params }) as TicketRow | undefined;
    return row ? toTicketRecord(row) : undefined;
  }

  /** Every active user of `role` with the number of tickets they hold in `openStatuses`. */
  workloadsByRole(role: Role, openStatuses: readonly TicketStatus[]): AgentWorkload[] {
    const list = inList('status', openStatuses);
    const rows = this.db
      .prepare(
        `SELECT u.id AS agent_id, u.full_name AS agent_name,
                COALESCE(SUM(CASE WHEN t.status IN (${list.sql}) THEN 1 ELSE 0 END), 0) AS open_count,
                MAX(t.assigned_at) AS last_assigned_at
           FROM users u
           LEFT JOIN tickets t ON t.assignee_id = u.id
          WHERE u.role = :role AND u.is_active = 1
          GROUP BY u.id, u.full_name
          ORDER BY u.id`,
      )
      .all({ role, ...list.params }) as unknown as Array<{ agent_id: number; agent_name: string; open_count: number; last_assigned_at: string | null }>;
    return rows.map((r) => ({
      agentId: r.agent_id,
      agentName: r.agent_name,
      openCount: Number(r.open_count),
      lastAssignedAt: r.last_assigned_at,
    }));
  }
}
