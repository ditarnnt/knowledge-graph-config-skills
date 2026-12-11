/**
 * Implements: TC-12, LON-F03, LON-F04, LON-F06, LON-F07, LON-F37, BRL-09, BRL-10, BRL-11, BRL-12, BRL-13, BRL-14,
 *             BRL-15, BRL-18, BRL-19, BRL-20, BRL-21, BRL-75, API-09, API-10, API-11, API-12, API-13, API-14, API-15
 * Application business logic: create, update, detail with allowedActions, submit completeness check,
 * supervisor review and the single place that changes a status (`changeStatus`) - it checks the workflow map,
 * writes the status, the status-history row and the audit row together (DEC-010, DEC-012).
 *
 * Rules of the layer:
 *  - all writes run inside `this.transaction(...)`
 *  - data authorization (ownership / scope) is enforced here; role checks per route are in *.routes.ts
 */
import { actorOf, type Actor } from '../../common/actor';
import { Errors } from '../../common/errors';
import { maskTail } from '../../common/mask';
import type { ApplicationStatus, AuthUser, Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { AuditService } from '../audit/audit.service';
import type { DocumentsRepository } from '../documents/documents.repository';
import type { ParametersService } from '../parameters/parameters.service';
import type { TasksService } from '../tasks/tasks.service';
import type { ChecksService } from '../checks/checks.service';
import { allowedActions, type AllowedAction } from './applications.actions';
import { completeness, formatApplicationNo, validateFields } from './applications.rules';
import type { ApplicantBody, ReviewBody } from './applications.schema';
import { assertTransition } from './applications.workflow';
import type { ApplicationsRepository, StatusExtras } from './applications.repository';
import type { ApplicantInput, ApplicantRow, ApplicationRow, StatusHistoryRow } from './applications.types';

export interface ApplicationDetail {
  id: number;
  applicationNo: string;
  status: ApplicationStatus;
  product: string;
  requestType: string;
  segment: string;
  channel: string;
  ownerId: number;
  ownerName: string;
  adverseFlag: boolean;
  verificationResult: string | null;
  tier: number | null;
  rejectReason: string | null;
  rejectedAt: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  applicant: ApplicantRow;
  allowedActions: AllowedAction[];
  permissions: { canEdit: boolean };
}

/** Roles that work on an application beyond the stage they act in (read access, SEC-03). */
const WORKING_ROLES = new Set([
  'SALES_SUPERVISOR', 'EDD_OFFICER', 'VERIFICATION_OFFICER', 'CREDIT_ANALYST', 'APPROVER', 'LETTER_OFFICER',
  'LETTER_TEAM_LEADER', 'DISBURSEMENT_OFFICER', 'BUSINESS_ADMIN', 'MONITORING_USER',
]);

export class ApplicationsService {
  /** Set by container.ts after construction (checks service needs this service to move status). */
  checks!: ChecksService;

  constructor(
    private readonly repo: ApplicationsRepository,
    private readonly documents: DocumentsRepository,
    private readonly parameters: ParametersService,
    private readonly tasks: TasksService,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  // ---------------------------------------------------------------- access

  /** Loads an application the user may see: Sales Officer only own; other roles by their working role (SEC-03). */
  getVisible(id: number, user: AuthUser): ApplicationRow {
    const app = this.repo.findById(id);
    if (!app) throw Errors.notFound('Application', id);
    if (user.role === 'SALES_OFFICER' && app.ownerId !== user.id) throw Errors.notFound('Application', id);
    if (user.role !== 'SALES_OFFICER' && !WORKING_ROLES.has(user.role)) {
      // USER_ADMIN has no access to applications.
      throw Errors.forbidden();
    }
    return app;
  }

  private assertEditable(app: ApplicationRow, user: AuthUser): void {
    if (user.role !== 'SALES_OFFICER' || app.ownerId !== user.id) throw Errors.forbidden('Only the owning Sales Officer can change this application');
    if (app.status !== 'DRAFT' && app.status !== 'RETURNED') {
      throw Errors.invalidTransition(`Application data cannot be changed in status ${app.status}`);
    }
  }

  // ---------------------------------------------------------------- create / update / detail

  /** Creates a Draft application, optionally pre-filled from a lead (BRL-09, BRL-11, BRL-14). */
  create(user: AuthUser, leadId: number | null = null, prefill: ApplicantInput = {}): ApplicationRow {
    return this.transaction(() => {
      const now = this.now();
      const nowIso = now.toISOString();
      const year = now.getUTCFullYear();
      const seq = this.repo.nextSeq(year);
      const id = this.repo.insertApplication({ applicationNo: formatApplicationNo(year, seq), year, seq, leadId, ownerId: user.id }, nowIso);
      this.repo.insertApplicant(id, nowIso);
      if (Object.keys(prefill).length > 0) this.repo.updateApplicant(id, prefill, nowIso);
      this.repo.insertHistory({ applicationId: id, from: null, to: 'DRAFT', actorId: user.id, remarks: null }, nowIso);
      this.audit.record({ entityType: 'APPLICATION', entityId: id, applicationId: id, action: 'CREATED', actorId: user.id, changes: 'status: - -> DRAFT' });
      return this.repo.findById(id) as ApplicationRow;
    });
  }

  getDetail(id: number, user: AuthUser): ApplicationDetail {
    const app = this.getVisible(id, user);
    const applicant = this.repo.findApplicant(id);
    const actions = allowedActions(app, user);
    return {
      id: app.id,
      applicationNo: app.applicationNo,
      status: app.status,
      product: app.product,
      requestType: app.requestType,
      segment: app.segment,
      channel: 'Sales Officer',
      ownerId: app.ownerId,
      ownerName: this.repo.ownerName(app.ownerId),
      adverseFlag: app.adverseFlag,
      verificationResult: app.verificationResult,
      tier: app.tier,
      rejectReason: app.rejectReason,
      rejectedAt: app.rejectedAt,
      submittedAt: app.submittedAt,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
      applicant,
      allowedActions: actions,
      permissions: { canEdit: actions.includes('SAVE') },
    };
  }

  update(id: number, body: ApplicantBody, user: AuthUser): ApplicationDetail {
    return this.transaction(() => {
      const app = this.getVisible(id, user);
      this.assertEditable(app, user);
      const input = body as ApplicantInput;
      const details = validateFields(input, this.parameters.creditParams(), this.now());
      if (details.length > 0) throw Errors.validation('Application data is not valid', details);
      const before = this.repo.findApplicant(id);
      this.repo.updateApplicant(id, input, this.now().toISOString());
      const changes = Object.entries(input)
        .filter(([k, v]) => String(before[k as keyof ApplicantRow] ?? '') !== String(v))
        .map(([k, v]) => {
          const was = before[k as keyof ApplicantRow];
          const sensitive = k === 'nationalId' || k === 'mobilePhone';
          const fmt = (x: unknown) => (sensitive ? maskTail(String(x ?? '')) : String(x ?? '-'));
          return `${k}: ${fmt(was)} -> ${fmt(v)}`;
        });
      if (changes.length > 0) {
        this.audit.record({ entityType: 'APPLICATION', entityId: id, applicationId: id, action: 'UPDATED', actorId: user.id, changes: changes.join('\n') });
      }
      return this.getDetail(id, user);
    });
  }

  // ---------------------------------------------------------------- status change (single place)

  /**
   * Moves an application to a new status inside the caller's transaction: workflow check, status row,
   * history row and audit row (BRL-75, DEC-010, DEC-012).
   */
  changeStatus(app: ApplicationRow, to: ApplicationStatus, actor: Actor, remarks: string | null = null, extras: StatusExtras = {}): void {
    assertTransition(app.status, to, actor.role, remarks);
    const nowIso = this.now().toISOString();
    this.repo.setStatus(app.id, to, nowIso, extras);
    this.repo.insertHistory({ applicationId: app.id, from: app.status, to, actorId: actor.id, remarks }, nowIso);
    this.audit.record({
      entityType: 'APPLICATION', entityId: app.id, applicationId: app.id, action: 'STATUS_CHANGED', actorId: actor.id,
      changes: `status: ${app.status} -> ${to}`, remarks,
    });
  }

  /** Reject helper: stores where / when / why for the recontest window. */
  reject(app: ApplicationRow, actor: Actor, reason: string): void {
    this.changeStatus(app, 'REJECTED', actor, reason, {
      rejectedFromStatus: app.status,
      rejectedAt: this.now().toISOString(),
      rejectReason: reason,
    });
    // Close every open task of the application: the work stops with the rejection.
    for (const task of this.tasks.openFor(app.id)) {
      this.tasks.completeFor(app.id, [task.taskType], actor.id, 'Closed by rejection');
    }
  }

  reload(id: number): ApplicationRow {
    return this.repo.findById(id) as ApplicationRow;
  }

  // ---------------------------------------------------------------- submit / review

  /** Submit and resubmit (BRL-18, BRL-19). */
  submit(id: number, user: AuthUser): ApplicationDetail {
    return this.transaction(() => {
      const app = this.getVisible(id, user);
      if (user.role !== 'SALES_OFFICER' || app.ownerId !== user.id) throw Errors.forbidden('Only the owning Sales Officer can submit');
      if (app.status !== 'DRAFT' && app.status !== 'RETURNED') {
        throw Errors.invalidTransition(`Action SUBMIT is not allowed in status ${app.status}`);
      }
      const applicant = this.repo.findApplicant(id);
      const docTypes = new Set(this.documents.currentTypes(id));
      const missing = completeness(applicant, docTypes, this.parameters.creditParams(), this.now());
      if (missing.length > 0) throw Errors.validation('Application is incomplete', missing);
      this.changeStatus(app, 'SUBMITTED', actorOf(user), null, { submittedAt: app.submittedAt ?? this.now().toISOString() });
      this.tasks.create({
        applicationId: id,
        taskType: 'REVIEW',
        role: 'SALES_SUPERVISOR',
        excludeUserIds: [app.ownerId],
        hoursKey: 'TARGET_HOURS_REVIEW',
      });
      return this.getDetail(id, user);
    });
  }

  /** Sales Supervisor review: FORWARD starts the nine checks, RETURN needs a reason (BRL-20, BRL-21). */
  review(id: number, body: ReviewBody, user: AuthUser): ApplicationDetail {
    return this.transaction(() => {
      const app = this.getVisible(id, user);
      if (app.status !== 'SUBMITTED') {
        throw Errors.invalidTransition(`Action ${body.decision} is not allowed in status ${app.status}`, [
          { field: 'decision', issue: `Allowed in ${app.status}: ${app.status === 'DRAFT' ? 'none (submit first)' : 'none'}` },
        ]);
      }
      if (app.ownerId === user.id) throw Errors.forbidden('The reviewer must be a different user from the owner');
      if (body.decision === 'RETURN') {
        const reason = (body.reason ?? '').trim();
        if (!reason) throw Errors.validation('A reason is required', [{ field: 'reason', issue: 'Required' }]);
        this.changeStatus(app, 'RETURNED', actorOf(user), reason);
        this.tasks.completeFor(id, ['REVIEW'], user.id);
      } else {
        this.changeStatus(app, 'DATA_CHECK', actorOf(user), body.reason?.trim() || null);
        this.tasks.completeFor(id, ['REVIEW'], user.id);
        this.checks.runAll(this.reload(id), actorOf(user));
      }
      return this.getDetail(id, user);
    });
  }

  history(id: number, user: AuthUser): StatusHistoryRow[] {
    this.getVisible(id, user);
    return this.repo.listHistory(id);
  }

  /** Whether the application has exactly one applicant row (always true by schema; used by tests). */
  applicantOf(id: number): ApplicantRow {
    return this.repo.findApplicant(id);
  }

  setAdverse(id: number, flag: boolean): void {
    this.repo.setAdverse(id, flag);
  }

  analystIdOf(id: number): number | null {
    return this.repo.analystId(id);
  }

  setTier(id: number, tier: number | null): void {
    this.repo.setTier(id, tier);
  }
}
