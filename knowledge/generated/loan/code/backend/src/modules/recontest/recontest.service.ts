/**
 * Implements: TC-20, LON-F29, BRL-62, BRL-63, API-46, API-47, ASM-037
 * Recontest: starts only from REJECTED, once, within RECONTEST_DAYS of rejected_at, by the Sales Supervisor or
 * Credit Analyst. An Approver (not the owner / analyst) decides. ACCEPT restores rejected_from_status and
 * recreates the task of that stage; DECLINE returns to REJECTED.
 */
import { actorOf } from '../../common/actor';
import { Errors } from '../../common/errors';
import type { ApplicationStatus, AuthUser, Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { ApplicationsService } from '../applications/applications.service';
import type { ApplicationRow } from '../applications/applications.types';
import type { ApprovalService } from '../approval/approval.service';
import type { AuditService } from '../audit/audit.service';
import type { ChecksService } from '../checks/checks.service';
import type { CreditService } from '../credit/credit.service';
import type { ParametersService } from '../parameters/parameters.service';
import type { TasksService } from '../tasks/tasks.service';
import type { VerificationService } from '../verification/verification.service';
import type { RecontestRepository } from './recontest.repository';

const DAY_MS = 24 * 3_600_000;
const RESTORABLE: ApplicationStatus[] = ['DATA_CHECK', 'VERIFICATION', 'CREDIT', 'APPROVAL'];

export class RecontestService {
  constructor(
    private readonly repo: RecontestRepository,
    private readonly applications: ApplicationsService,
    private readonly approval: ApprovalService,
    private readonly checks: ChecksService,
    private readonly verification: VerificationService,
    private readonly credit: CreditService,
    private readonly parameters: ParametersService,
    private readonly tasks: TasksService,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  start(applicationId: number, reasonRaw: string, user: AuthUser): { applicationId: number; status: string } {
    return this.transaction(() => {
      const app = this.applications.getVisible(applicationId, user);
      if (app.status !== 'REJECTED') {
        throw Errors.invalidTransition(`A recontest can only start from REJECTED (current status ${app.status})`);
      }
      if (this.repo.find(applicationId)) throw Errors.conflict('A recontest was already started for this application');
      const days = this.parameters.int('RECONTEST_DAYS');
      const rejectedAt = app.rejectedAt ? Date.parse(app.rejectedAt) : 0;
      if (this.now().getTime() - rejectedAt > days * DAY_MS) {
        throw Errors.businessRule(`The recontest window of ${days} days has passed`);
      }
      const from = app.rejectedFromStatus;
      if (!from || !RESTORABLE.includes(from)) throw Errors.businessRule('This rejection cannot be recontested');
      const reason = reasonRaw.trim();
      this.repo.insert({ applicationId, reason, fromStatus: from, startedBy: user.id }, this.now().toISOString());
      this.applications.changeStatus(app, 'RECONTEST', actorOf(user), reason);
      const analystExcluded = this.applications.analystIdOf(applicationId);
      this.tasks.create({
        applicationId, taskType: 'RECONTEST_DECISION', role: 'APPROVER', tierRequired: app.tier,
        excludeUserIds: [app.ownerId, ...(analystExcluded === null ? [] : [analystExcluded])], hoursKey: 'TARGET_HOURS_APPROVAL',
      });
      this.audit.record({ entityType: 'RECONTEST', entityId: applicationId, applicationId, action: 'STARTED', actorId: user.id, changes: `from: - -> ${from}`, remarks: reason });
      return { applicationId, status: 'RECONTEST' };
    });
  }

  decide(applicationId: number, outcome: 'ACCEPT' | 'DECLINE', noteRaw: string, user: AuthUser): { applicationId: number; status: string } {
    return this.transaction(() => {
      const app = this.applications.getVisible(applicationId, user);
      if (app.status !== 'RECONTEST') throw Errors.invalidTransition(`Action is not allowed in status ${app.status}`);
      this.approval.assertMayDecide({ ...app, tier: app.tier ?? 1 }, user);
      const recontest = this.repo.find(applicationId);
      if (!recontest || recontest.outcome) throw Errors.conflict('This recontest is already decided');
      const note = noteRaw.trim();
      this.repo.decide(applicationId, outcome === 'ACCEPT' ? 'ACCEPTED' : 'DECLINED', note, user.id, this.now().toISOString());
      this.tasks.completeFor(applicationId, ['RECONTEST_DECISION'], user.id);
      this.audit.record({ entityType: 'RECONTEST', entityId: applicationId, applicationId, action: 'DECIDED', actorId: user.id, changes: `outcome: - -> ${outcome}`, remarks: note });
      if (outcome === 'DECLINE') {
        this.applications.changeStatus(app, 'REJECTED', actorOf(user), note);
        return { applicationId, status: 'REJECTED' };
      }
      const target = recontest.fromStatus as ApplicationStatus;
      this.applications.changeStatus(app, target, actorOf(user), note);
      this.restore(this.applications.reload(applicationId), target, user);
      return { applicationId, status: target };
    });
  }

  /** Recreates the work of the stage the application was rejected from. */
  private restore(app: ApplicationRow, target: ApplicationStatus, user: AuthUser): void {
    if (target === 'DATA_CHECK') this.checks.reopen(app, actorOf(user));
    else if (target === 'VERIFICATION') this.verification.reopen(app);
    else if (target === 'CREDIT') this.credit.reopenTask(app.id);
    else if (target === 'APPROVAL') this.approval.reopenTask(app);
  }
}
