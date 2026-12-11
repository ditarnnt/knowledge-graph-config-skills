/**
 * Implements: TC-14, TC-25, LON-F08, LON-F09, LON-F10, LON-F11, BRL-22, BRL-23, BRL-24, BRL-25, BRL-26, BRL-27,
 *             BRL-28, BRL-29, BRL-30, API-20, API-21, API-22, API-23, API-24, API-25
 * Runs the nine checks through CheckPort, stores results, retries, the Hit decision, the automatic proceed
 * rule and EDD completion. Every public write method joins the caller's transaction (DEC-012).
 */
import type { Actor } from '../../common/actor';
import { actorOf, SYSTEM_ACTOR } from '../../common/actor';
import { Errors } from '../../common/errors';
import { CHECK_TYPES, type AuthUser, type CheckType, type Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { CheckPort } from '../../adapters/ports';
import type { ApplicationsService } from '../applications/applications.service';
import type { ApplicationRow } from '../applications/applications.types';
import type { AuditService } from '../audit/audit.service';
import type { DocumentsService, UploadedFile } from '../documents/documents.service';
import type { ParametersService } from '../parameters/parameters.service';
import type { TasksService } from '../tasks/tasks.service';
import type { VerificationService } from '../verification/verification.service';
import { canProceed, exhausted } from './checks.rules';
import type { ChecksRepository } from './checks.repository';
import type { ChecksView } from './checks.types';

export class ChecksService {
  constructor(
    private readonly repo: ChecksRepository,
    private readonly port: CheckPort,
    private readonly applications: ApplicationsService,
    private readonly documents: DocumentsService,
    private readonly verification: VerificationService,
    private readonly tasks: TasksService,
    private readonly parameters: ParametersService,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  /** Runs all nine checks when the application enters DATA_CHECK (BRL-22). */
  runAll(app: ApplicationRow, actor: Actor): void {
    const applicant = this.applications.applicantOf(app.id);
    const nowIso = this.now().toISOString();
    let anyHit = false;
    let amlHit = false;
    for (const type of CHECK_TYPES) {
      const res = this.port.run(type, { applicationId: app.id, nationalId: applicant.nationalId ?? '' }, 0);
      this.repo.upsert({ applicationId: app.id, checkType: type, result: res.result, reference: res.reference, message: res.message, retryCount: 0 }, nowIso);
      this.audit.record({
        entityType: 'CHECK', entityId: `${app.id}:${type}`, applicationId: app.id, action: 'CHECK_RUN', actorId: actor.id,
        changes: `${type}: ${res.result}`,
      });
      if (res.result === 'HIT') anyHit = true;
      if (type === 'AML' && res.result === 'HIT') amlHit = true;
    }
    if (anyHit) this.markAdverse(app.id);
    if (amlHit) this.triggerEdd(app.id);
    this.evaluate(app.id);
  }

  /** Recontest accepted into DATA_CHECK: clear the old results and run the nine checks again (ASM-056). */
  reopen(app: ApplicationRow, actor: Actor): void {
    this.repo.clear(app.id);
    this.applications.setAdverse(app.id, false);
    this.runAll(app, actor);
  }

  private markAdverse(applicationId: number): void {
    this.applications.setAdverse(applicationId, true);
    if (this.tasks.openFor(applicationId, ['CHECK_DECISION']).length === 0) {
      this.tasks.create({ applicationId, taskType: 'CHECK_DECISION', role: 'CREDIT_ANALYST', hoursKey: 'TARGET_HOURS_CHECK' });
    }
  }

  /** AML Hit creates the EDD task once (BRL-29). */
  private triggerEdd(applicationId: number): void {
    if (this.tasks.allFor(applicationId, ['EDD']).length === 0) {
      this.tasks.create({ applicationId, taskType: 'EDD', role: 'EDD_OFFICER', hoursKey: 'TARGET_HOURS_EDD' });
    }
  }

  view(applicationId: number, user: AuthUser): ChecksView {
    const app = this.applications.getVisible(applicationId, user);
    const max = this.parameters.int('MAX_CHECK_RETRIES');
    const checks = this.repo.list(applicationId);
    const eddTasks = this.tasks.allFor(applicationId, ['EDD']);
    const eddRequired = eddTasks.length > 0;
    const eddCompleted = eddRequired && eddTasks.every((t) => t.status === 'DONE');
    return {
      adverseFlag: app.adverseFlag,
      maxRetries: max,
      eddRequired,
      eddCompleted,
      canProceed: canProceed(checks, eddRequired, eddCompleted),
      checks: checks.map((c) => ({ ...c, retriesLeft: Math.max(0, max - c.retryCount) })),
    };
  }

  private requireDataCheck(applicationId: number, user: AuthUser): ApplicationRow {
    const app = this.applications.getVisible(applicationId, user);
    if (app.status !== 'DATA_CHECK') {
      throw Errors.invalidTransition(`Action is not allowed in status ${app.status}`, [{ field: 'status', issue: 'Allowed in DATA_CHECK only' }]);
    }
    return app;
  }

  /** Retry a check in ERROR, at most MAX_CHECK_RETRIES times (BRL-24). */
  retry(applicationId: number, type: CheckType, user: AuthUser): ChecksView {
    return this.transaction(() => {
      const app = this.requireDataCheck(applicationId, user);
      const check = this.repo.find(applicationId, type);
      if (!check) throw Errors.notFound('Check', type);
      if (check.result !== 'ERROR') throw Errors.conflict(`Check ${type} is not in Error`);
      const max = this.parameters.int('MAX_CHECK_RETRIES');
      if (check.retryCount >= max) throw Errors.conflict(`Retry limit reached for ${type} (limit ${max})`, [{ field: type, issue: 'Retry limit reached' }]);
      const attempt = check.retryCount + 1;
      const applicant = this.applications.applicantOf(applicationId);
      const res = this.port.run(type, { applicationId, nationalId: applicant.nationalId ?? '' }, attempt);
      this.repo.upsert({ applicationId, checkType: type, result: res.result, reference: res.reference, message: res.message, retryCount: attempt }, this.now().toISOString());
      this.audit.record({
        entityType: 'CHECK', entityId: `${applicationId}:${type}`, applicationId, action: 'CHECK_RETRIED', actorId: user.id,
        changes: `${type}: ERROR -> ${res.result} (retry ${attempt})`,
      });
      if (res.result === 'HIT') {
        this.markAdverse(applicationId);
        if (type === 'AML') this.triggerEdd(applicationId);
      }
      this.evaluate(app.id);
      return this.view(applicationId, user);
    });
  }

  /** Credit Analyst decides one Hit: Proceed or Reject, reason mandatory (BRL-25). */
  decideHit(applicationId: number, type: CheckType, decision: 'PROCEED' | 'REJECT', reason: string, user: AuthUser): ChecksView {
    return this.transaction(() => {
      const app = this.requireDataCheck(applicationId, user);
      const check = this.repo.find(applicationId, type);
      if (!check) throw Errors.notFound('Check', type);
      if (check.result !== 'HIT') throw Errors.conflict(`Check ${type} has no Hit to decide`);
      if (check.hitDecision) throw Errors.conflict(`The Hit of ${type} is already decided`);
      const text = reason.trim();
      if (!text) throw Errors.validation('A reason is required', [{ field: 'reason', issue: 'Required' }]);
      this.repo.decide(applicationId, type, decision, text, user.id, this.now().toISOString());
      this.audit.record({
        entityType: 'CHECK', entityId: `${applicationId}:${type}`, applicationId, action: 'HIT_DECIDED', actorId: user.id,
        changes: `hit decision: - -> ${decision}`, remarks: text,
      });
      if (decision === 'REJECT') {
        this.applications.reject(app, actorOf(user), text);
        return this.view(applicationId, user);
      }
      const undecided = this.repo.list(applicationId).some((c) => c.result === 'HIT' && !c.hitDecision);
      if (!undecided) this.tasks.completeFor(applicationId, ['CHECK_DECISION'], user.id);
      this.evaluate(app.id);
      return this.view(applicationId, user);
    });
  }

  /** Credit Analyst rejects in DATA_CHECK when a Hit exists or a check stays in Error after the last retry (ASM-050). */
  rejectApplication(applicationId: number, reason: string, user: AuthUser): void {
    this.transaction(() => {
      const app = this.requireDataCheck(applicationId, user);
      const text = reason.trim();
      if (!text) throw Errors.validation('A reason is required', [{ field: 'reason', issue: 'Required' }]);
      const max = this.parameters.int('MAX_CHECK_RETRIES');
      const checks = this.repo.list(applicationId);
      const allowed = checks.some((c) => c.result === 'HIT') || checks.some((c) => exhausted(c, max));
      if (!allowed) {
        throw Errors.businessRule('Rejection is allowed only when a Hit exists or a check stays in Error after the last retry');
      }
      this.applications.reject(app, actorOf(user), text);
    });
  }

  uploadEdd(applicationId: number, file: UploadedFile, user: AuthUser): ReturnType<DocumentsService['uploadEdd']> {
    const app = this.applications.getVisible(applicationId, user);
    const open = this.tasks.openFor(app.id, ['EDD']).some((t) => t.assigneeId === user.id);
    return this.documents.uploadEdd(applicationId, file, user, open);
  }

  /** EDD Officer completes the EDD task; needs at least one EDD document (BRL-30). */
  completeEdd(applicationId: number, note: string, user: AuthUser): ChecksView {
    return this.transaction(() => {
      const app = this.requireDataCheck(applicationId, user);
      const task = this.tasks.openFor(applicationId, ['EDD']).find((t) => t.assigneeId === user.id);
      if (!task) throw Errors.forbidden('You have no open EDD task for this application');
      if (!this.documents.hasEddDocument(applicationId)) {
        throw Errors.validation('An EDD document is required', [{ field: 'file', issue: 'Upload at least one EDD document first' }]);
      }
      this.tasks.completeFor(applicationId, ['EDD'], user.id, note.trim() || null);
      this.audit.record({ entityType: 'EDD', entityId: task.id, applicationId, action: 'TASK_DONE', actorId: user.id, remarks: note.trim() || null });
      this.evaluate(app.id);
      return this.view(applicationId, user);
    });
  }

  /** Moves DATA_CHECK -> VERIFICATION by the System when the proceed rule holds (BRL-26). */
  private evaluate(applicationId: number): void {
    const app = this.applications.reload(applicationId);
    if (app.status !== 'DATA_CHECK') return;
    const checks = this.repo.list(applicationId);
    const eddTasks = this.tasks.allFor(applicationId, ['EDD']);
    const eddDone = eddTasks.length > 0 && eddTasks.every((t) => t.status === 'DONE');
    if (!canProceed(checks, eddTasks.length > 0, eddDone)) return;
    this.applications.changeStatus(app, 'VERIFICATION', SYSTEM_ACTOR);
    this.verification.openVerification(this.applications.reload(applicationId));
  }
}
