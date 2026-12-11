/**
 * Implements: TC-16, TC-25, LON-F15, LON-F16, LON-F17, LON-F18, LON-F19, BRL-37, BRL-38, BRL-39, BRL-40, BRL-41, BRL-42,
 *             BRL-43, BRL-44, BRL-45, BRL-46, BRL-65, API-30, API-31, API-32, API-33, API-34, API-35
 * Credit assessment: TOB, calculated limit, adjustments, annuity, score request, tier, send to approval.
 * Stored results keep a snapshot of the parameters used (BRL-65).
 */
import { actorOf } from '../../common/actor';
import { Errors } from '../../common/errors';
import type { AuthUser, Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { ScoringPort } from '../../adapters/ports';
import type { ApplicationsService } from '../applications/applications.service';
import type { ApplicationRow } from '../applications/applications.types';
import type { AuditService } from '../audit/audit.service';
import type { ParametersService } from '../parameters/parameters.service';
import type { CreditParams } from '../parameters/parameters.types';
import type { TasksService } from '../tasks/tasks.service';
import { annuity, calculateLimit, limitAdjustmentRange, limitCeiling, riskBand, tierFor, tob } from './credit.calc';
import type { CreditRepository } from './credit.repository';
import type { CreditRow, CreditView } from './credit.types';

export class CreditService {
  constructor(
    private readonly repo: CreditRepository,
    private readonly scoring: ScoringPort,
    private readonly applications: ApplicationsService,
    private readonly parameters: ParametersService,
    private readonly tasks: TasksService,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  /**
   * Called when the application enters CREDIT from VERIFICATION: computes TOB, the limit, the first credit
   * structure and the instalment once (ASM-052), requests the score and creates the Credit Analyst task.
   */
  openCredit(app: ApplicationRow, actorId: number | null): void {
    if (!this.repo.find(app.id)) {
      const p = this.parameters.creditParams();
      const a = this.applications.applicantOf(app.id);
      const result = tob(
        {
          dateOfBirth: a.dateOfBirth ?? '1900-01-01',
          requestedAmount: a.requestedAmount ?? 0,
          tenorMonths: a.tenorMonths ?? 0,
          monthlyIncome: a.monthlyIncome ?? 0,
          employmentStartDate: a.employmentStartDate ?? this.now().toISOString().slice(0, 10),
        },
        p,
        this.now(),
      );
      const lim = calculateLimit(a.monthlyIncome ?? 0, a.monthlyObligations ?? 0, a.requestedAmount ?? 0, a.tenorMonths ?? 0, p);
      const tenor = a.tenorMonths ?? 0;
      this.repo.insert({
        applicationId: app.id,
        tobResult: result.result,
        tobDetail: JSON.stringify(result.criteria),
        calculatedLimit: lim.limit,
        structureAmount: lim.limit,
        structureTenor: tenor,
        instalment: annuity(lim.limit, p.ANNUAL_RATE, tenor),
        annualRate: p.ANNUAL_RATE,
        paramsSnapshot: JSON.stringify(p),
        updatedAt: this.now().toISOString(),
      });
      this.audit.record({
        entityType: 'CREDIT', entityId: app.id, applicationId: app.id, action: 'CREATED', actorId,
        changes: `tob: - -> ${result.result}\ncalculatedLimit: - -> ${lim.limit}`,
      });
      this.requestScore(app.id, applicant(a.nationalId), 0, actorId);
    }
    this.tasks.create({ applicationId: app.id, taskType: 'CREDIT', role: 'CREDIT_ANALYST', hoursKey: 'TARGET_HOURS_CREDIT' });
  }

  /** Task for the Credit Analyst after an approval Return or an accepted recontest. */
  reopenTask(applicationId: number): void {
    this.tasks.create({ applicationId, taskType: 'CREDIT', role: 'CREDIT_ANALYST', hoursKey: 'TARGET_HOURS_CREDIT' });
  }

  private requestScore(applicationId: number, nationalId: string, attempt: number, actorId: number | null): boolean {
    const res = this.scoring.score({ applicationId, nationalId }, attempt);
    const nowIso = this.now().toISOString();
    if (res.ok) {
      this.repo.setScore(applicationId, res.score, riskBand(res.score), attempt + 1, nowIso);
      this.audit.record({
        entityType: 'CREDIT', entityId: applicationId, applicationId, action: 'SCORE_RECEIVED', actorId,
        changes: `score: - -> ${res.score}\nriskBand: - -> ${riskBand(res.score)}`,
      });
      return true;
    }
    this.repo.setScore(applicationId, null, null, attempt + 1, nowIso);
    this.audit.record({ entityType: 'CREDIT', entityId: applicationId, applicationId, action: 'SCORE_RECEIVED', actorId, changes: 'score: - -> ERROR' });
    return false;
  }

  private requireCredit(applicationId: number, user: AuthUser): { app: ApplicationRow; row: CreditRow } {
    const app = this.applications.getVisible(applicationId, user);
    if (app.status !== 'CREDIT') {
      throw Errors.invalidTransition(`Action is not allowed in status ${app.status}`, [{ field: 'status', issue: 'Allowed in CREDIT only' }]);
    }
    const row = this.repo.find(applicationId);
    if (!row) throw Errors.notFound('Credit assessment', applicationId);
    return { app, row };
  }

  private effectiveLimit(row: CreditRow): number {
    return row.adjustedLimit ?? row.calculatedLimit;
  }

  view(applicationId: number, user: AuthUser): CreditView {
    const app = this.applications.getVisible(applicationId, user);
    const row = this.repo.find(applicationId);
    if (!row) throw Errors.notFound('Credit assessment', applicationId);
    const p = JSON.parse(row.paramsSnapshot) as CreditParams;
    const current = this.parameters.creditParams();
    const a = this.applications.applicantOf(applicationId);
    const effective = this.effectiveLimit(row);
    const blockers: string[] = [];
    if (row.tobResult === 'FAIL') blockers.push('TOB failed');
    if (effective <= 0) blockers.push('No repayment capacity (limit is 0)');
    if (row.score === null) blockers.push('Score not received');
    return {
      tob: { result: row.tobResult, criteria: JSON.parse(row.tobDetail) },
      calculatedLimit: row.calculatedLimit,
      adjustedLimit: row.adjustedLimit,
      effectiveLimit: effective,
      limitAdjustReason: row.limitAdjustReason,
      limitRange: {
        ...limitAdjustmentRange(row.calculatedLimit, current.LIMIT_ADJUST_PCT),
        max: Math.min(limitAdjustmentRange(row.calculatedLimit, current.LIMIT_ADJUST_PCT).max, limitCeiling(a.requestedAmount ?? 0, current)),
      },
      structure: { amount: row.structureAmount, tenorMonths: row.structureTenor },
      instalment: row.instalment,
      annualRate: p.ANNUAL_RATE ?? row.annualRate,
      score: row.score,
      riskBand: row.riskBand,
      scoreError: row.score === null && row.scoreAttempts > 0,
      tier: app.tier ?? tierFor(row.structureAmount, current),
      canSendToApproval: blockers.length === 0,
      blockers,
    };
  }

  retryScore(applicationId: number, user: AuthUser): CreditView {
    return this.transaction(() => {
      const { row } = this.requireCredit(applicationId, user);
      if (row.score !== null) throw Errors.conflict('The score was already received');
      const a = this.applications.applicantOf(applicationId);
      this.requestScore(applicationId, applicant(a.nationalId), row.scoreAttempts, user.id);
      this.repo.setAnalyst(applicationId, user.id, this.now().toISOString());
      return this.view(applicationId, user);
    });
  }

  adjustLimit(applicationId: number, limit: number, reason: string, user: AuthUser): CreditView {
    return this.transaction(() => {
      const { row } = this.requireCredit(applicationId, user);
      const text = reason.trim();
      if (!text) throw Errors.validation('A reason is required', [{ field: 'reason', issue: 'Required' }]);
      const p = this.parameters.creditParams();
      const a = this.applications.applicantOf(applicationId);
      const range = limitAdjustmentRange(row.calculatedLimit, p.LIMIT_ADJUST_PCT);
      const ceiling = limitCeiling(a.requestedAmount ?? 0, p);
      if (!Number.isInteger(limit) || limit < 0 || limit > ceiling) {
        throw Errors.businessRule('The limit is outside the allowed range', [{ field: 'limit', issue: `Must be between 0 and ${ceiling}` }]);
      }
      if (limit < range.min || limit > range.max) {
        throw Errors.businessRule('The limit is outside the allowed adjustment range', [
          { field: 'limit', issue: `Must be within +/- ${p.LIMIT_ADJUST_PCT}% of ${row.calculatedLimit} (${range.min} - ${range.max})` },
        ]);
      }
      const before = this.effectiveLimit(row);
      const amount = Math.min(row.structureAmount, limit);
      this.repo.setLimit(applicationId, limit, text, amount, annuity(amount, row.annualRate, row.structureTenor), user.id, this.now().toISOString());
      this.audit.record({
        entityType: 'CREDIT', entityId: applicationId, applicationId, action: 'LIMIT_ADJUSTED', actorId: user.id,
        changes: `limit: ${before} -> ${limit}`, remarks: text,
      });
      return this.view(applicationId, user);
    });
  }

  adjustStructure(applicationId: number, amount: number, tenor: number, reason: string, user: AuthUser): CreditView {
    return this.transaction(() => {
      const { row } = this.requireCredit(applicationId, user);
      const text = reason.trim();
      if (!text) throw Errors.validation('A reason is required', [{ field: 'reason', issue: 'Required' }]);
      const p = this.parameters.creditParams();
      const effective = this.effectiveLimit(row);
      if (!Number.isInteger(amount) || amount <= 0 || amount > effective) {
        throw Errors.businessRule('The amount exceeds the limit', [{ field: 'amount', issue: `Must be above 0 and at most ${effective}` }]);
      }
      if (!Number.isInteger(tenor) || tenor < p.TENOR_MIN || tenor > p.TENOR_MAX) {
        throw Errors.businessRule('The tenor is outside the product range', [{ field: 'tenor', issue: `Must be between ${p.TENOR_MIN} and ${p.TENOR_MAX} months` }]);
      }
      this.repo.setStructure(applicationId, amount, tenor, annuity(amount, row.annualRate, tenor), user.id, this.now().toISOString());
      this.audit.record({
        entityType: 'CREDIT', entityId: applicationId, applicationId, action: 'STRUCTURE_ADJUSTED', actorId: user.id,
        changes: `amount: ${row.structureAmount} -> ${amount}\ntenor: ${row.structureTenor} -> ${tenor}`, remarks: text,
      });
      return this.view(applicationId, user);
    });
  }

  /** Send to approval: TOB Pass, limit above 0, structure defined, score received (BRL-44, BRL-45, BRL-46). */
  sendToApproval(applicationId: number, user: AuthUser): CreditView {
    return this.transaction(() => {
      const { app, row } = this.requireCredit(applicationId, user);
      const view = this.view(applicationId, user);
      if (!view.canSendToApproval) {
        throw Errors.businessRule('The application cannot be sent to approval', view.blockers.map((b) => ({ field: 'credit', issue: b })));
      }
      const tier = tierFor(row.structureAmount, this.parameters.creditParams());
      this.repo.setAnalyst(applicationId, user.id, this.now().toISOString());
      this.applications.setTier(applicationId, tier);
      this.applications.changeStatus(app, 'APPROVAL', actorOf(user));
      this.tasks.completeFor(applicationId, ['CREDIT'], user.id);
      this.tasks.create({
        applicationId,
        taskType: 'APPROVAL',
        role: 'APPROVER',
        tierRequired: tier,
        excludeUserIds: [app.ownerId, user.id],
        hoursKey: 'TARGET_HOURS_APPROVAL',
      });
      this.audit.record({ entityType: 'CREDIT', entityId: applicationId, applicationId, action: 'SENT_TO_APPROVAL', actorId: user.id, changes: `tier: - -> ${tier}` });
      return this.view(applicationId, user);
    });
  }

  /** Reject on TOB Fail or no repayment capacity (BRL-44). */
  reject(applicationId: number, reason: string, user: AuthUser): void {
    this.transaction(() => {
      const { app, row } = this.requireCredit(applicationId, user);
      const text = reason.trim();
      if (!text) throw Errors.validation('A reason is required', [{ field: 'reason', issue: 'Required' }]);
      if (row.tobResult !== 'FAIL' && this.effectiveLimit(row) > 0) {
        throw Errors.businessRule('Rejection here is allowed only when TOB failed or the limit is 0');
      }
      this.repo.setAnalyst(applicationId, user.id, this.now().toISOString());
      this.applications.reject(app, actorOf(user), text);
    });
  }
}

const applicant = (nationalId: string | null): string => nationalId ?? '';
