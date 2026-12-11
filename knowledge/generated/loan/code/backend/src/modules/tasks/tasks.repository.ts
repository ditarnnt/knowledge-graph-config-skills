/**
 * Implements: TC-21, TC-26, LON-F32, LON-F33, ENT-20
 */
import { BaseRepository, type SqlValue } from '../../db/base';
import { offsetOf } from '../../common/http';
import type { PageRequest, TaskType } from '../../common/types';
import type { TaskRow, TaskView } from './tasks.types';

const VIEW = `SELECT t.*, a.application_no, u.full_name AS assignee_name
               FROM tasks t JOIN applications a ON a.id = t.application_id
               LEFT JOIN users u ON u.id = t.assignee_id`;

type ViewDb = Omit<TaskView, 'overdue'>;

export interface TaskFilter {
  /** Visible to the user: own tasks or the unassigned pool of the role. Undefined = all (supervisor). */
  scope?: { userId: number; role: string };
  status?: string;
  taskType?: string;
  assigneeId?: number;
  applicationId?: number;
  openOnly?: boolean;
}

export class TasksRepository extends BaseRepository {
  insert(t: Omit<TaskRow, 'id' | 'doneAt' | 'doneBy' | 'note'>): number {
    return this.run(
      `INSERT INTO tasks (application_id, task_type, role, tier_required, assignee_id, status, due_at, assigned_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      t.applicationId, t.taskType, t.role, t.tierRequired, t.assigneeId, t.status, t.dueAt, t.assignedAt, t.createdAt,
    ).id;
  }

  findById(id: number): TaskRow | undefined {
    return this.one<TaskRow>('SELECT * FROM tasks WHERE id = ?', id);
  }

  findView(id: number): ViewDb | undefined {
    return this.one<ViewDb>(`${VIEW} WHERE t.id = ?`, id);
  }

  /** Open (not DONE) tasks of an application, optionally of given types. */
  openForApplication(applicationId: number, types?: readonly TaskType[]): TaskRow[] {
    const typeClause = types?.length ? ` AND task_type IN (${types.map(() => '?').join(',')})` : '';
    return this.all<TaskRow>(
      `SELECT * FROM tasks WHERE application_id = ? AND status <> 'DONE'${typeClause} ORDER BY id`,
      applicationId, ...(types ?? []),
    );
  }

  forApplication(applicationId: number, types?: readonly TaskType[]): TaskRow[] {
    const typeClause = types?.length ? ` AND task_type IN (${types.map(() => '?').join(',')})` : '';
    return this.all<TaskRow>(`SELECT * FROM tasks WHERE application_id = ?${typeClause} ORDER BY id`, applicationId, ...(types ?? []));
  }

  markDone(id: number, doneBy: number | null, nowIso: string, note: string | null = null): void {
    this.run("UPDATE tasks SET status = 'DONE', done_at = ?, done_by = ?, note = COALESCE(?, note) WHERE id = ?", nowIso, doneBy, note, id);
  }

  assign(id: number, assigneeId: number, nowIso: string, status: 'OPEN' | 'IN_PROGRESS'): void {
    this.run('UPDATE tasks SET assignee_id = ?, assigned_at = ?, status = ? WHERE id = ?', assigneeId, nowIso, status, id);
  }

  setStatus(id: number, status: 'OPEN' | 'IN_PROGRESS'): void {
    this.run('UPDATE tasks SET status = ? WHERE id = ?', status, id);
  }

  openCount(userId: number): number {
    return this.scalar("SELECT COUNT(*) FROM tasks WHERE assignee_id = ? AND status IN ('OPEN','IN_PROGRESS')", userId);
  }

  /** The user's own open task with the earliest due time. */
  ownNext(userId: number): TaskRow | undefined {
    return this.one<TaskRow>(
      "SELECT * FROM tasks WHERE assignee_id = ? AND status IN ('OPEN','IN_PROGRESS') ORDER BY due_at ASC, id ASC LIMIT 1",
      userId,
    );
  }

  /** The unassigned pool task of a role with the earliest due time (APPROVAL: tier_required <= user tier). */
  poolNext(role: string, tier: number | null, excludeApplicationIds: number[]): TaskRow | undefined {
    const params: SqlValue[] = [role];
    let tierClause = '';
    if (role === 'APPROVER') {
      tierClause = ' AND (tier_required IS NULL OR tier_required <= ?)';
      params.push(tier ?? 0);
    }
    const exclude = excludeApplicationIds.length ? ` AND application_id NOT IN (${excludeApplicationIds.map(() => '?').join(',')})` : '';
    params.push(...excludeApplicationIds);
    return this.one<TaskRow>(
      `SELECT * FROM tasks WHERE role = ? AND assignee_id IS NULL AND status = 'OPEN'${tierClause}${exclude} ORDER BY due_at ASC, id ASC LIMIT 1`,
      ...params,
    );
  }

  list(filter: TaskFilter, page: PageRequest, order: 'due_at' | 'created_at'): { items: ViewDb[]; total: number } {
    const where: string[] = [];
    const params: SqlValue[] = [];
    if (filter.scope) {
      where.push('(t.assignee_id = ? OR (t.assignee_id IS NULL AND t.role = ?))');
      params.push(filter.scope.userId, filter.scope.role);
    }
    if (filter.openOnly) where.push("t.status <> 'DONE'");
    if (filter.status) { where.push('t.status = ?'); params.push(filter.status); }
    if (filter.taskType) { where.push('t.task_type = ?'); params.push(filter.taskType); }
    if (filter.assigneeId !== undefined) { where.push('t.assignee_id = ?'); params.push(filter.assigneeId); }
    if (filter.applicationId !== undefined) { where.push('t.application_id = ?'); params.push(filter.applicationId); }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
    const total = this.scalar(`SELECT COUNT(*) FROM tasks t${clause}`, ...params);
    const items = this.all<ViewDb>(
      `${VIEW}${clause} ORDER BY t.${order} ASC, t.id ASC LIMIT ? OFFSET ?`,
      ...params, page.pageSize, offsetOf(page),
    );
    return { items, total };
  }

  /** Done tasks in a date range, for report RPT-02. */
  doneBetween(fromIso: string, toIso: string): Array<{ taskType: string; createdAt: string; doneAt: string; dueAt: string }> {
    return this.all(
      "SELECT task_type, created_at, done_at, due_at FROM tasks WHERE status = 'DONE' AND done_at >= ? AND done_at <= ?",
      fromIso, toIso,
    );
  }

  /** Owner and credit analyst of an application (segregation of duties, SEC-04). */
  ownerAndAnalyst(applicationId: number): { ownerId: number | null; analystId: number | null } {
    const r = this.one<{ ownerId: number; analystId: number | null }>(
      `SELECT a.owner_id, c.analyst_id FROM applications a
       LEFT JOIN credit_assessments c ON c.application_id = a.id WHERE a.id = ?`,
      applicationId,
    );
    return { ownerId: r?.ownerId ?? null, analystId: r?.analystId ?? null };
  }

  openDueBefore(nowIso: string): Array<{ taskType: string }> {
    return this.all("SELECT task_type FROM tasks WHERE status <> 'DONE' AND due_at < ?", nowIso);
  }
}
