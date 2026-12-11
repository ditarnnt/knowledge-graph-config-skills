/**
 * Implements: TC-17, TC-25, LON-F21, LON-F23, LON-F24, BRL-48, BRL-49, BRL-50, BRL-54, BRL-55, API-37, API-38, SEC-04
 * SKK, PK and insurance order letter: generation, two-step review (Officer, then Team Leader), Return creates a
 * new version and restarts at the Officer, four-eyes rule (the Team Leader must differ from the Officer).
 */
import { actorOf } from '../../common/actor';
import { Errors } from '../../common/errors';
import type { AuthUser, Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { InsurancePort } from '../../adapters/ports';
import type { ApplicationsService } from '../applications/applications.service';
import type { AuditService } from '../audit/audit.service';
import type { CreditRepository } from '../credit/credit.repository';
import type { OffersService } from '../offers/offers.service';
import type { TasksService } from '../tasks/tasks.service';
import type { LettersRepository } from './letters.repository';
import { pkText, skkText } from './letters.template';
import type { LetterData, LetterRow, LetterType, LetterView, ReviewStep } from './letters.types';

const TASKS = {
  SKK: { officer: 'SKK_OFFICER', leader: 'SKK_LEADER', hours: 'TARGET_HOURS_SKK', status: 'SKK_REVIEW' },
  PK: { officer: 'PK_OFFICER', leader: 'PK_LEADER', hours: 'TARGET_HOURS_PK', status: 'PK_REVIEW' },
} as const;

export class LettersService {
  /** Set by container.ts (offers need letters to generate the PK; letters need offers to issue the link). */
  offers!: OffersService;

  constructor(
    private readonly repo: LettersRepository,
    private readonly credit: CreditRepository,
    private readonly applications: ApplicationsService,
    private readonly tasks: TasksService,
    private readonly insurance: InsurancePort,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  private data(applicationId: number): LetterData {
    const app = this.applications.reload(applicationId);
    const applicant = this.applications.applicantOf(applicationId);
    const row = this.credit.find(applicationId);
    if (!row) throw Errors.internal('Credit assessment is missing');
    return {
      applicationNo: app.applicationNo,
      applicantName: applicant.fullName ?? '',
      amount: row.structureAmount,
      tenorMonths: row.structureTenor,
      instalment: row.instalment,
      annualRate: row.annualRate,
      date: this.now().toISOString().slice(0, 10),
    };
  }

  /** Generates a new version of an SKK or PK in review and the Officer task. */
  private generateReviewed(applicationId: number, type: 'SKK' | 'PK', actorId: number | null): LetterRow {
    const cfg = TASKS[type];
    const d = this.data(applicationId);
    const version = this.repo.maxVersion(applicationId, type) + 1;
    const id = this.repo.insert(
      { applicationId, letterType: type, version, content: type === 'SKK' ? skkText(d) : pkText(d), status: 'IN_REVIEW' },
      this.now().toISOString(),
    );
    this.audit.record({
      entityType: 'LETTER', entityId: id, applicationId, action: 'GENERATED', actorId, changes: `letter: - -> ${type} v${version}`,
    });
    this.tasks.create({ applicationId, taskType: cfg.officer, role: 'LETTER_OFFICER', hoursKey: cfg.hours });
    return this.repo.findById(id) as LetterRow;
  }

  /** Called when the Approver approves (status already SKK_REVIEW). */
  generateSkk(applicationId: number, actorId: number | null): void {
    this.generateReviewed(applicationId, 'SKK', actorId);
  }

  /** Called when the applicant accepts the offer: PK in review and the insurance order letter (BRL-53, BRL-54, BRL-55). */
  generatePkAndInsurance(applicationId: number): void {
    this.generateReviewed(applicationId, 'PK', null);
    const d = this.data(applicationId);
    const id = this.repo.insert(
      {
        applicationId, letterType: 'INSURANCE', version: 1, status: 'GENERATED',
        content: this.insurance.orderLetterText({ applicationNo: d.applicationNo, applicantName: d.applicantName, insuredAmount: d.amount, tenorMonths: d.tenorMonths }),
      },
      this.now().toISOString(),
    );
    this.audit.record({ entityType: 'LETTER', entityId: id, applicationId, action: 'GENERATED', actorId: null, changes: 'letter: - -> INSURANCE v1' });
  }

  private toView(letter: LetterRow): LetterView {
    const reviews = this.repo.reviews(letter.id);
    let nextStep: ReviewStep | null = null;
    if (letter.status === 'IN_REVIEW') nextStep = reviews.some((r) => r.step === 'OFFICER' && r.decision === 'APPROVE') ? 'TEAM_LEADER' : 'OFFICER';
    return { ...letter, reviews, nextStep };
  }

  list(applicationId: number, user: AuthUser): LetterView[] {
    this.applications.getVisible(applicationId, user);
    return this.repo.listByApplication(applicationId).map((l) => this.toView(l));
  }

  review(letterId: number, decision: 'APPROVE' | 'RETURN', remarksRaw: string, user: AuthUser): LetterView {
    return this.transaction(() => {
      const letter = this.repo.findById(letterId);
      if (!letter) throw Errors.notFound('Letter', letterId);
      const app = this.applications.getVisible(letter.applicationId, user);
      if (letter.letterType === 'INSURANCE' || letter.status !== 'IN_REVIEW') {
        throw Errors.invalidTransition(`Letter ${letter.letterType} v${letter.version} is not in review`);
      }
      const cfg = TASKS[letter.letterType];
      if (app.status !== cfg.status) throw Errors.invalidTransition(`Review is not allowed in status ${app.status}`);

      const reviews = this.repo.reviews(letter.id);
      const officerApproval = reviews.find((r) => r.step === 'OFFICER' && r.decision === 'APPROVE');
      const step: ReviewStep = officerApproval ? 'TEAM_LEADER' : 'OFFICER';
      const userStep: ReviewStep = user.role === 'LETTER_OFFICER' ? 'OFFICER' : 'TEAM_LEADER';
      if (userStep !== step) {
        throw Errors.invalidTransition(`This letter is waiting for the ${step === 'OFFICER' ? 'Letter Officer' : 'Letter Team Leader'} review`);
      }
      if (step === 'TEAM_LEADER' && officerApproval && officerApproval.reviewerId === user.id) {
        throw Errors.forbidden('The Team Leader must be a different user from the Officer who reviewed this letter');
      }
      const remarks = remarksRaw.trim();
      if (decision === 'RETURN' && !remarks) throw Errors.validation('Remarks are required for Return', [{ field: 'remarks', issue: 'Required' }]);

      this.repo.insertReview({ letterId, step, decision, remarks: remarks || null, reviewerId: user.id }, this.now().toISOString());
      this.audit.record({
        entityType: 'LETTER', entityId: letterId, applicationId: app.id, action: 'REVIEWED', actorId: user.id,
        changes: `${step}: - -> ${decision}`, remarks: remarks || null,
      });

      if (decision === 'RETURN') {
        this.repo.setStatus(letterId, 'SUPERSEDED');
        this.tasks.completeFor(app.id, [cfg.officer, cfg.leader], user.id, 'Letter returned');
        this.generateReviewed(app.id, letter.letterType, user.id);
      } else if (step === 'OFFICER') {
        this.tasks.completeFor(app.id, [cfg.officer], user.id);
        this.tasks.create({ applicationId: app.id, taskType: cfg.leader, role: 'LETTER_TEAM_LEADER', excludeUserIds: [user.id], hoursKey: cfg.hours });
      } else {
        this.repo.setStatus(letterId, 'APPROVED');
        this.tasks.completeFor(app.id, [cfg.leader], user.id);
        if (letter.letterType === 'SKK') {
          this.applications.changeStatus(app, 'OFFER_SENT', actorOf(user));
          this.offers.issue(this.applications.reload(app.id));
        } else {
          this.applications.changeStatus(app, 'PRE_DISB', actorOf(user));
          this.tasks.create({ applicationId: app.id, taskType: 'DISBURSEMENT', role: 'DISBURSEMENT_OFFICER', hoursKey: 'TARGET_HOURS_DISBURSEMENT' });
        }
      }
      return this.toView(this.repo.findById(letterId) as LetterRow);
    });
  }

  /** Latest letter of a type (used by the disbursement requirements). */
  latest(applicationId: number, type: LetterType): LetterRow | undefined {
    return this.repo.latest(applicationId, type);
  }
}
