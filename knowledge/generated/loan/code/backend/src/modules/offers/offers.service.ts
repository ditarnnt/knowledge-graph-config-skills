/**
 * Implements: TC-18, LON-F22, BRL-51, BRL-52, BRL-53, API-39, API-40, SEC-12
 * One-time offer link: 32 random bytes in hex, only the SHA-256 is stored (DEC-014). The link is visible only in
 * the OFFER_ISSUED notification text (ASM-047). An unknown, used or expired link gives LINK_INVALID (410) with
 * the same text and no data.
 */
import { APPLICANT_ACTOR, SYSTEM_ACTOR } from '../../common/actor';
import { Errors } from '../../common/errors';
import { sha256Hex } from '../../common/ids';
import type { Clock, Generators } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { ApplicationsService } from '../applications/applications.service';
import type { ApplicationRow } from '../applications/applications.types';
import type { AuditService } from '../audit/audit.service';
import type { CreditRepository } from '../credit/credit.repository';
import type { LettersService } from '../letters/letters.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { ParametersService } from '../parameters/parameters.service';
import type { TasksService } from '../tasks/tasks.service';
import type { OffersRepository } from './offers.repository';
import type { OfferRow, OfferSummary } from './offers.types';

const DAY_MS = 24 * 3_600_000;

export class OffersService {
  constructor(
    private readonly repo: OffersRepository,
    private readonly credit: CreditRepository,
    private readonly applications: ApplicationsService,
    private readonly letters: LettersService,
    private readonly notifications: NotificationsService,
    private readonly parameters: ParametersService,
    private readonly tasks: TasksService,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
    private readonly generators: Generators,
    private readonly publicBaseUrl: string,
  ) {}

  /** Creates the offer and writes the link into the OFFER_ISSUED notification (inside the caller's transaction). */
  issue(app: ApplicationRow): void {
    const token = this.generators.token();
    const now = this.now();
    const expiresAt = new Date(now.getTime() + this.parameters.int('OFFER_VALID_DAYS') * DAY_MS).toISOString();
    const id = this.repo.insert({ applicationId: app.id, tokenHash: sha256Hex(token), expiresAt }, now.toISOString());
    const applicant = this.applications.applicantOf(app.id);
    this.notifications.notify(
      app.id,
      'OFFER_ISSUED',
      `Dear ${applicant.fullName ?? 'customer'}, your Fleksi Aktif offer for application ${app.applicationNo} is ready. ` +
        `Open ${this.publicBaseUrl}/offer/${token} before ${expiresAt.slice(0, 10)} to answer. The link can be used once.`,
    );
    this.audit.record({ entityType: 'OFFER', entityId: id, applicationId: app.id, action: 'ISSUED', actorId: null, changes: `expiresAt: - -> ${expiresAt}` });
  }

  /** Returns the offer for a usable link or throws LINK_INVALID. */
  private usable(token: string): { offer: OfferRow; app: ApplicationRow } {
    const offer = this.repo.findByHash(sha256Hex(token));
    if (!offer || offer.usedAt !== null || offer.expiresAt < this.now().toISOString()) throw Errors.linkInvalid();
    const app = this.applications.reload(offer.applicationId);
    if (app.status !== 'OFFER_SENT') throw Errors.linkInvalid();
    return { offer, app };
  }

  summary(token: string): OfferSummary {
    const { offer, app } = this.usable(token);
    const row = this.credit.find(app.id);
    if (!row) throw Errors.linkInvalid();
    return {
      applicationNo: app.applicationNo,
      applicantName: this.applications.applicantOf(app.id).fullName ?? '',
      amount: row.structureAmount,
      tenorMonths: row.structureTenor,
      instalment: row.instalment,
      annualRate: row.annualRate,
      validUntil: offer.expiresAt,
    };
  }

  answer(token: string, answer: 'ACCEPT' | 'DECLINE', reason: string | undefined): { applicationNo: string; answer: string; status: string } {
    return this.transaction(() => {
      const { offer, app } = this.usable(token);
      const text = reason?.trim() || null;
      this.repo.markAnswered(offer.id, answer, text, this.now().toISOString());
      this.audit.record({ entityType: 'OFFER', entityId: offer.id, applicationId: app.id, action: 'ANSWERED', actorId: null, changes: `answer: - -> ${answer}`, remarks: text });
      if (answer === 'ACCEPT') {
        this.applications.changeStatus(app, 'PK_REVIEW', APPLICANT_ACTOR);
        this.letters.generatePkAndInsurance(app.id);
        this.notifications.notify(
          app.id,
          'OFFER_ACCEPTED',
          `Thank you. We received your acceptance for application ${app.applicationNo}. The credit agreement is being prepared.`,
        );
      } else {
        this.applications.changeStatus(app, 'DECLINED', APPLICANT_ACTOR, text);
      }
      return { applicationNo: app.applicationNo, answer, status: this.applications.reload(app.id).status };
    });
  }

  latest(applicationId: number): OfferRow | undefined {
    return this.repo.latest(applicationId);
  }

  /** Daily job: unanswered offers past their expiry move the application to EXPIRED (BRL-53). */
  expireDue(): number {
    return this.transaction(() => {
      let count = 0;
      for (const due of this.repo.dueForExpiry(this.now().toISOString())) {
        const app = this.applications.reload(due.applicationId);
        if (app.status !== 'OFFER_SENT') continue;
        this.applications.changeStatus(app, 'EXPIRED', SYSTEM_ACTOR, 'Offer link expired');
        this.tasks.completeFor(app.id, ['SKK_OFFICER', 'SKK_LEADER'], null);
        count += 1;
      }
      return count;
    });
  }
}
