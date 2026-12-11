/**
 * Implements: TC-15, LON-F12, LON-F13, LON-F14, BRL-31, BRL-32, BRL-33, BRL-34, BRL-35, BRL-36, API-26, API-27, API-28, API-29
 * Verification strategy tasks, result recording, automatic overall result and analyst finalisation.
 */
import { actorOf, SYSTEM_ACTOR } from '../../common/actor';
import { Errors } from '../../common/errors';
import { VERIFICATION_TYPES, type AuthUser, type Clock, type TaskType, type VerificationType } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { ApplicationsService } from '../applications/applications.service';
import type { ApplicationsRepository } from '../applications/applications.repository';
import type { ApplicationRow } from '../applications/applications.types';
import type { AuditService } from '../audit/audit.service';
import type { CreditService } from '../credit/credit.service';
import type { SettingsRepository } from '../settings/settings.repository';
import type { TasksService } from '../tasks/tasks.service';
import { overall } from './verification.rules';
import type { VerificationRepository } from './verification.repository';
import type { OverallResult, VerificationOutcome, VerificationView } from './verification.types';

const taskTypeOf = (type: VerificationType): TaskType => `VERIFY_${type}` as TaskType;
const VERIFY_TASKS: TaskType[] = VERIFICATION_TYPES.map(taskTypeOf);

export class VerificationService {
  /** Set by container.ts (credit is built after verification needs it). */
  credit!: CreditService;

  constructor(
    private readonly repo: VerificationRepository,
    private readonly settings: SettingsRepository,
    private readonly applications: ApplicationsService,
    private readonly appRepo: ApplicationsRepository,
    private readonly tasks: TasksService,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  /** One result row and one task per REQUIRED type when the application enters VERIFICATION (BRL-31). */
  openVerification(app: ApplicationRow): void {
    for (const s of this.settings.strategy(app.segment)) {
      if (s.requirement !== 'REQUIRED') continue;
      this.repo.insert(app.id, s.verificationType, 'REQUIRED');
      this.tasks.create({ applicationId: app.id, taskType: taskTypeOf(s.verificationType), role: 'VERIFICATION_OFFICER', hoursKey: 'TARGET_HOURS_VERIFY' });
    }
  }

  /** Recontest accepted into VERIFICATION: clear the results and create the tasks again. */
  reopen(app: ApplicationRow): void {
    this.repo.resetAll(app.id);
    this.appRepo.setVerification(app.id, null, null);
    for (const row of this.repo.list(app.id)) {
      this.tasks.create({ applicationId: app.id, taskType: taskTypeOf(row.verificationType), role: 'VERIFICATION_OFFICER', hoursKey: 'TARGET_HOURS_VERIFY' });
    }
  }

  view(applicationId: number, user: AuthUser): VerificationView {
    const app = this.applications.getVisible(applicationId, user);
    const items = this.repo.list(applicationId);
    return {
      overallResult: app.verificationResult,
      referReason: app.verificationReason,
      allRecorded: items.length > 0 && items.every((i) => i.result !== null),
      items,
    };
  }

  private requireVerification(applicationId: number, user: AuthUser): ApplicationRow {
    const app = this.applications.getVisible(applicationId, user);
    if (app.status !== 'VERIFICATION') {
      throw Errors.invalidTransition(`Action is not allowed in status ${app.status}`, [{ field: 'status', issue: 'Allowed in VERIFICATION only' }]);
    }
    return app;
  }

  /** Records or corrects one result; a note is mandatory for Failed and Inconclusive (BRL-32). */
  record(applicationId: number, type: string, result: VerificationOutcome, note: string, user: AuthUser): VerificationView {
    return this.transaction(() => {
      const app = this.requireVerification(applicationId, user);
      if (app.verificationResult === 'REFER') throw Errors.conflict('The overall result is already referred to the Credit Analyst');
      const row = this.repo.find(applicationId, type);
      if (!row) throw Errors.notFound('Verification type', type);
      const text = note.trim();
      if ((result === 'FAILED' || result === 'INCONCLUSIVE') && !text) {
        throw Errors.validation('A note is required', [{ field: 'note', issue: 'Required for Failed and Inconclusive' }]);
      }
      const before = row.result ?? '-';
      this.repo.record(applicationId, type, result, text || null, user.id, this.now().toISOString());
      this.audit.record({
        entityType: 'VERIFICATION', entityId: `${applicationId}:${type}`, applicationId, action: 'VERIFICATION_RECORDED', actorId: user.id,
        changes: `${type}: ${before} -> ${result}`, remarks: text || null,
      });
      this.tasks.completeFor(applicationId, [taskTypeOf(type as VerificationType)], user.id);
      this.decideOverall(app.id, user);
      return this.view(applicationId, user);
    });
  }

  /** Overall result is decided automatically when every row is recorded (BRL-33, BRL-36). */
  private decideOverall(applicationId: number, user: AuthUser): void {
    const rows = this.repo.list(applicationId);
    const result = overall(rows.map((r) => r.result));
    if (!result) return;
    const app = this.applications.reload(applicationId);
    this.appRepo.setVerification(applicationId, result, null);
    if (result === 'VERIFIED') {
      this.applications.changeStatus(app, 'CREDIT', SYSTEM_ACTOR);
      this.credit.openCredit(this.applications.reload(applicationId), user.id);
    } else if (result === 'NOT_VERIFIED') {
      this.applications.reject(app, SYSTEM_ACTOR, 'Verification failed');
    } else {
      // REFER: the Credit Analyst finalises (API-29); a task makes it visible in My work.
      this.tasks.create({ applicationId, taskType: 'CREDIT', role: 'CREDIT_ANALYST', hoursKey: 'TARGET_HOURS_CREDIT' });
    }
  }

  /** Adds an optional verification type (BRL-31). */
  addOptional(applicationId: number, type: string, user: AuthUser): VerificationView {
    return this.transaction(() => {
      const app = this.requireVerification(applicationId, user);
      if (!(VERIFICATION_TYPES as readonly string[]).includes(type)) throw Errors.notFound('Verification type', type);
      if (app.verificationResult !== null) throw Errors.conflict('The verification result is already decided');
      if (this.repo.find(applicationId, type)) throw Errors.conflict(`Verification type ${type} is already in this application`);
      const strategy = this.settings.strategyRow(app.segment, type);
      if (strategy?.requirement === 'NOT_USED') throw Errors.businessRule(`Verification type ${type} is not used for this segment`);
      this.repo.insert(applicationId, type, 'OPTIONAL');
      this.tasks.create({ applicationId, taskType: taskTypeOf(type as VerificationType), role: 'VERIFICATION_OFFICER', hoursKey: 'TARGET_HOURS_VERIFY' });
      this.audit.record({
        entityType: 'VERIFICATION', entityId: `${applicationId}:${type}`, applicationId, action: 'CREATED', actorId: user.id, changes: `${type}: - -> OPTIONAL`,
      });
      return this.view(applicationId, user);
    });
  }

  /** Credit Analyst sets the final result of a referred application (BRL-34). */
  finalise(applicationId: number, result: 'VERIFIED' | 'NOT_VERIFIED', reason: string, user: AuthUser): VerificationView {
    return this.transaction(() => {
      const app = this.requireVerification(applicationId, user);
      if (app.verificationResult !== 'REFER') throw Errors.invalidTransition('Only a referred verification result can be finalised');
      const text = reason.trim();
      if (!text) throw Errors.validation('A reason is required', [{ field: 'reason', issue: 'Required' }]);
      this.appRepo.setVerification(applicationId, result as OverallResult, text);
      this.audit.record({
        entityType: 'VERIFICATION', entityId: applicationId, applicationId, action: 'DECIDED', actorId: user.id,
        changes: `overall: REFER -> ${result}`, remarks: text,
      });
      this.tasks.completeFor(applicationId, ['CREDIT'], user.id);
      if (result === 'VERIFIED') {
        this.applications.changeStatus(app, 'CREDIT', actorOf(user), text);
        this.credit.openCredit(this.applications.reload(applicationId), user.id);
      } else {
        this.applications.reject(app, actorOf(user), text);
      }
      return this.view(applicationId, user);
    });
  }
}

export { VERIFY_TASKS };
