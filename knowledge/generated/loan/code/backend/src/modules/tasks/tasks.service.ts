/**
 * Implements: TC-21, LON-F32, LON-F33, LON-F34, BRL-67, BRL-68, BRL-69, BRL-70, BRL-71, BRL-72, API-48, API-49, API-50
 * Task creation per stage, automatic assignment, Get next work, reassignment, due time and Overdue flag.
 * Every write runs inside the caller's transaction (DEC-012).
 */
import { Errors } from '../../common/errors';
import { toPageResult } from '../../common/http';
import type { AuthUser, Clock, PageRequest, PageResult, Role, TaskType } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { AuditService } from '../audit/audit.service';
import type { ParametersService } from '../parameters/parameters.service';
import type { UsersRepository } from '../users/users.repository';
import { dueAt } from './tasks.time';
import type { TasksRepository } from './tasks.repository';
import type { NewTask, TaskRow, TaskView } from './tasks.types';

export class TasksService {
  constructor(
    private readonly repo: TasksRepository,
    private readonly users: UsersRepository,
    private readonly parameters: ParametersService,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
    private readonly tzOffsetHours: number,
  ) {}

  /** Creates a task for the role and assigns it automatically when someone qualifies (BRL-69). */
  create(input: NewTask): TaskRow {
    const now = this.now();
    const nowIso = now.toISOString();
    const hours = this.parameters.int(input.hoursKey);
    const due = dueAt(now, hours, this.parameters.workTime(), this.tzOffsetHours).toISOString();
    const assignee = this.pickAssignee(input.role, input.tierRequired ?? null, input.excludeUserIds ?? []);
    const id = this.repo.insert({
      applicationId: input.applicationId,
      taskType: input.taskType,
      role: input.role,
      tierRequired: input.tierRequired ?? null,
      assigneeId: assignee,
      status: 'OPEN',
      dueAt: due,
      assignedAt: assignee === null ? null : nowIso,
      createdAt: nowIso,
    });
    this.audit.record({
      entityType: 'TASK',
      entityId: id,
      applicationId: input.applicationId,
      action: 'TASK_ASSIGNED',
      actorId: null,
      changes: `${input.taskType}: ${assignee === null ? 'pool' : `user ${assignee}`}`,
    });
    return this.repo.findById(id) as TaskRow;
  }

  /** Fewest open tasks, then least recently assigned (never first), then lowest id; skips MAX_OPEN_TASKS (BRL-69). */
  pickAssignee(role: Role, tierRequired: number | null, exclude: number[]): number | null {
    const max = this.parameters.int('MAX_OPEN_TASKS');
    const candidates = this.users
      .candidatesForRole(role)
      .filter((c) => c.openTasks < max)
      .filter((c) => !exclude.includes(c.id))
      .filter((c) => tierRequired === null || (c.approverTier ?? 0) >= tierRequired);
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => {
      if (a.openTasks !== b.openTasks) return a.openTasks - b.openTasks;
      const la = a.lastAssignedAt ?? '';
      const lb = b.lastAssignedAt ?? '';
      if (la !== lb) return la < lb ? -1 : 1;
      return a.id - b.id;
    });
    return candidates[0].id;
  }

  /** Closes the open tasks of an application with the given types (no-op when none). */
  completeFor(applicationId: number, types: readonly TaskType[], doneBy: number | null, note: string | null = null): void {
    const nowIso = this.now().toISOString();
    for (const task of this.repo.openForApplication(applicationId, types)) {
      this.repo.markDone(task.id, doneBy, nowIso, note);
      this.audit.record({
        entityType: 'TASK', entityId: task.id, applicationId, action: 'TASK_DONE', actorId: doneBy,
        changes: `${task.taskType}: ${task.status} -> DONE`,
      });
    }
  }

  openFor(applicationId: number, types?: readonly TaskType[]): TaskRow[] {
    return this.repo.openForApplication(applicationId, types);
  }

  allFor(applicationId: number, types?: readonly TaskType[]): TaskRow[] {
    return this.repo.forApplication(applicationId, types);
  }

  private toView(row: Omit<TaskView, 'overdue'>): TaskView {
    return { ...row, overdue: row.status !== 'DONE' && row.dueAt < this.now().toISOString() };
  }

  /** Own tasks and the role pool; the Sales Supervisor sees all tasks (BRL-71). */
  list(
    filter: { status?: string; taskType?: string; assigneeId?: number; overdue?: boolean; applicationId?: number },
    page: PageRequest,
    user: AuthUser,
  ): PageResult<TaskView> {
    const scope = user.role === 'SALES_SUPERVISOR' ? undefined : { userId: user.id, role: user.role };
    const { items, total } = this.repo.list(
      { scope, status: filter.status, taskType: filter.taskType, assigneeId: filter.assigneeId, applicationId: filter.applicationId, openOnly: filter.overdue },
      page,
      'due_at',
    );
    const views = items.map((r) => this.toView(r)).filter((v) => !filter.overdue || v.overdue);
    return toPageResult(views, filter.overdue ? views.length : total, page);
  }

  /** Get next work (BRL-70). Returns null when there is nothing to do. */
  next(user: AuthUser): TaskView | null {
    return this.transaction(() => {
      const max = this.parameters.int('MAX_OPEN_TASKS');
      const open = this.repo.openCount(user.id);
      const own = this.repo.ownNext(user.id);
      if (own) {
        if (own.status === 'OPEN') this.repo.setStatus(own.id, 'IN_PROGRESS');
        return this.toView(this.repo.findView(own.id) as Omit<TaskView, 'overdue'>);
      }
      if (open >= max) {
        throw Errors.conflict(`You already have ${open} open tasks (limit ${max})`, [{ field: 'MAX_OPEN_TASKS', issue: 'Limit reached' }]);
      }
      // Segregation: skip pool tasks of applications this user owns or analysed.
      const excluded: number[] = [];
      for (let guard = 0; guard < 50; guard += 1) {
        const task = this.repo.poolNext(user.role, user.tier, excluded);
        if (!task) return null;
        if (this.isExcluded(task, user)) { excluded.push(task.applicationId); continue; }
        this.repo.assign(task.id, user.id, this.now().toISOString(), 'IN_PROGRESS');
        this.audit.record({ entityType: 'TASK', entityId: task.id, applicationId: task.applicationId, action: 'TASK_CLAIMED', actorId: user.id, changes: `${task.taskType}: pool -> user ${user.id}` });
        return this.toView(this.repo.findView(task.id) as Omit<TaskView, 'overdue'>);
      }
      return null;
    });
  }

  private isExcluded(task: TaskRow, user: AuthUser): boolean {
    const row = this.repo.ownerAndAnalyst(task.applicationId);
    if (task.taskType === 'REVIEW' || task.taskType === 'APPROVAL' || task.taskType === 'RECONTEST_DECISION') {
      if (row.ownerId === user.id) return true;
    }
    if ((task.taskType === 'APPROVAL' || task.taskType === 'RECONTEST_DECISION') && row.analystId === user.id) return true;
    return false;
  }

  /** Supervisor reassigns an open task to another active user of the same role (BRL-71). */
  reassign(taskId: number, assigneeId: number, reason: string, actor: AuthUser): TaskView {
    return this.transaction(() => {
      const task = this.repo.findById(taskId);
      if (!task) throw Errors.notFound('Task', taskId);
      if (task.status === 'DONE') throw Errors.conflict('A task that is Done cannot be reassigned');
      const target = this.users.findById(assigneeId);
      if (!target || !target.isActive) throw Errors.notFound('User', assigneeId);
      if (target.role !== task.role) throw Errors.validation('The assignee must have the same role as the task', [{ field: 'assigneeId', issue: `Role must be ${task.role}` }]);
      if (task.tierRequired !== null && (target.approverTier ?? 0) < task.tierRequired) {
        throw Errors.validation('The assignee tier is too low for this task', [{ field: 'assigneeId', issue: `Tier ${task.tierRequired} required` }]);
      }
      const before = task.assigneeId;
      this.repo.assign(taskId, assigneeId, this.now().toISOString(), 'OPEN');
      this.audit.record({
        entityType: 'TASK', entityId: taskId, applicationId: task.applicationId, action: 'TASK_REASSIGNED', actorId: actor.id,
        changes: `assignee: ${before ?? 'pool'} -> ${assigneeId}`, remarks: reason,
      });
      return this.toView(this.repo.findView(taskId) as Omit<TaskView, 'overdue'>);
    });
  }

  find(taskId: number): TaskRow | undefined {
    return this.repo.findById(taskId);
  }
}
