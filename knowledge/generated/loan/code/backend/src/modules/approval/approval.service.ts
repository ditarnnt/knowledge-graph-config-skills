/**
 * Implements: TC-16, LON-F19, LON-F20, BRL-46, BRL-47, BRL-48, API-36, SEC-04
 * Approver decision: tier >= application tier, never the owner or the credit analyst of the application.
 * APPROVE generates the SKK, RETURN creates a new Credit task, REJECT goes through applications.reject.
 */
import { actorOf } from '../../common/actor';
import { Errors } from '../../common/errors';
import type { AuthUser, Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { ApplicationsRepository } from '../applications/applications.repository';
import type { ApplicationsService } from '../applications/applications.service';
import type { ApplicationRow } from '../applications/applications.types';
import type { AuditService } from '../audit/audit.service';
import type { CreditService } from '../credit/credit.service';
import type { LettersService } from '../letters/letters.service';
import type { TasksService } from '../tasks/tasks.service';
import type { ApprovalRepository } from './approval.repository';
import type { ApprovalResult } from './approval.types';

export class ApprovalService {
  constructor(
    private readonly repo: ApprovalRepository,
    private readonly applications: ApplicationsService,
    private readonly appRepo: ApplicationsRepository,
    private readonly credit: CreditService,
    private readonly letters: LettersService,
    private readonly tasks: TasksService,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  /** Approver may decide only when the tier fits and he or she neither entered nor analysed the application. */
  assertMayDecide(app: ApplicationRow, user: AuthUser): void {
    if ((user.tier ?? 0) < (app.tier ?? 1)) throw Errors.forbidden(`This application needs an Approver of tier ${app.tier ?? 1} or higher`);
    if (app.ownerId === user.id) throw Errors.forbidden('An Approver cannot decide an application he or she entered');
    if (this.appRepo.analystId(app.id) === user.id) throw Errors.forbidden('An Approver cannot decide an application he or she analysed');
  }

  decide(applicationId: number, decision: 'APPROVE' | 'REJECT' | 'RETURN', noteRaw: string, user: AuthUser): ApprovalResult {
    return this.transaction(() => {
      const app = this.applications.getVisible(applicationId, user);
      if (app.status !== 'APPROVAL') {
        throw Errors.invalidTransition(`Action ${decision} is not allowed in status ${app.status}`, [{ field: 'status', issue: 'Allowed in APPROVAL only' }]);
      }
      this.assertMayDecide(app, user);
      const note = noteRaw.trim();
      if ((decision === 'REJECT' || decision === 'RETURN') && !note) {
        throw Errors.validation('A note is required', [{ field: 'note', issue: 'Required for Reject and Return' }]);
      }
      this.repo.insert({ applicationId, tier: app.tier ?? 1, decision, note: note || null, approverId: user.id }, this.now().toISOString());
      this.audit.record({
        entityType: 'APPROVAL', entityId: applicationId, applicationId, action: 'DECIDED', actorId: user.id,
        changes: `decision: - -> ${decision}`, remarks: note || null,
      });
      if (decision === 'APPROVE') {
        this.applications.changeStatus(app, 'SKK_REVIEW', actorOf(user));
        this.tasks.completeFor(applicationId, ['APPROVAL'], user.id);
        this.letters.generateSkk(applicationId, user.id);
      } else if (decision === 'RETURN') {
        this.applications.changeStatus(app, 'CREDIT', actorOf(user), note);
        this.tasks.completeFor(applicationId, ['APPROVAL'], user.id);
        this.credit.reopenTask(applicationId);
      } else {
        this.applications.reject(app, actorOf(user), note);
      }
      return { applicationId, decision, status: this.applications.reload(applicationId).status };
    });
  }

  /** Approval task after an accepted recontest (same tier, same exclusions). */
  reopenTask(app: ApplicationRow): void {
    this.tasks.create({
      applicationId: app.id, taskType: 'APPROVAL', role: 'APPROVER', tierRequired: app.tier ?? 1,
      excludeUserIds: [app.ownerId, ...(this.appRepo.analystId(app.id) !== null ? [this.appRepo.analystId(app.id) as number] : [])],
      hoursKey: 'TARGET_HOURS_APPROVAL',
    });
  }
}
