/**
 * Implements: TC-19, TC-25, LON-F25, LON-F26, LON-F27, LON-NF12, BRL-56, BRL-57, BRL-58, BRL-59, BRL-60, API-41, API-42, API-43
 * Pre-disbursement checklist (COP) and the disbursement itself. Disburse is ONE transaction: loan account,
 * CEMTEX record, disbursement row, status DISBURSED, audit and notification. Any adapter Error throws
 * ADAPTER_ERROR and the whole transaction rolls back (DEC-012).
 */
import { actorOf } from '../../common/actor';
import { Errors } from '../../common/errors';
import type { AuthUser, Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { CemtexPort, CoreBankingPort } from '../../adapters/ports';
import type { ApplicationsService } from '../applications/applications.service';
import type { AuditService } from '../audit/audit.service';
import type { CreditRepository } from '../credit/credit.repository';
import type { LettersRepository } from '../letters/letters.repository';
import type { NotificationsService } from '../notifications/notifications.service';
import type { OffersRepository } from '../offers/offers.repository';
import type { SettingsRepository } from '../settings/settings.repository';
import type { TasksService } from '../tasks/tasks.service';
import { allMet, requirements } from './disbursement.rules';
import type { DisbursementRepository } from './disbursement.repository';
import type { DisbursementRow, DisbursementView } from './disbursement.types';

export class DisbursementService {
  constructor(
    private readonly repo: DisbursementRepository,
    private readonly settings: SettingsRepository,
    private readonly letters: LettersRepository,
    private readonly offers: OffersRepository,
    private readonly credit: CreditRepository,
    private readonly coreBanking: CoreBankingPort,
    private readonly cemtex: CemtexPort,
    private readonly applications: ApplicationsService,
    private readonly notifications: NotificationsService,
    private readonly tasks: TasksService,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  view(applicationId: number, user: AuthUser): DisbursementView {
    this.applications.getVisible(applicationId, user);
    const items = this.settings.copItems(true);
    const ticks = new Map(this.repo.ticks(applicationId).map((t) => [t.copItemId, t]));
    const pk = this.letters.latest(applicationId, 'PK');
    const insurance = this.letters.latest(applicationId, 'INSURANCE');
    const offer = this.offers.latest(applicationId);
    const reqs = requirements({
      pkApproved: pk?.status === 'APPROVED',
      insuranceGenerated: insurance?.status === 'GENERATED',
      copTotal: items.length,
      copTicked: items.filter((i) => ticks.has(i.id)).length,
      offerAccepted: offer?.answer === 'ACCEPT',
      offerExpiredBeforeAnswer: !!offer && !!offer.usedAt && offer.usedAt > offer.expiresAt,
    });
    return {
      requirements: reqs,
      allMet: allMet(reqs),
      copItems: items.map((i) => ({
        itemId: i.id, label: i.label, ticked: ticks.has(i.id),
        tickedBy: ticks.get(i.id)?.tickedBy ?? null, tickedAt: ticks.get(i.id)?.tickedAt ?? null,
      })),
      disbursement: this.repo.find(applicationId) ?? null,
    };
  }

  tick(applicationId: number, itemId: number, user: AuthUser): DisbursementView {
    return this.transaction(() => {
      const app = this.applications.getVisible(applicationId, user);
      if (app.status !== 'PRE_DISB') throw Errors.invalidTransition(`Action is not allowed in status ${app.status}`);
      const item = this.settings.copItem(itemId);
      if (!item || !item.isActive) throw Errors.notFound('COP item', itemId);
      if (this.repo.tick(applicationId, itemId, user.id, this.now().toISOString())) {
        this.audit.record({
          entityType: 'COP', entityId: `${applicationId}:${itemId}`, applicationId, action: 'COP_TICKED', actorId: user.id, changes: `item: - -> ${item.label}`,
        });
      }
      return this.view(applicationId, user);
    });
  }

  disburse(applicationId: number, user: AuthUser): DisbursementRow {
    return this.transaction(() => {
      const app = this.applications.getVisible(applicationId, user);
      if (this.repo.find(applicationId)) throw Errors.conflict('This application has already been disbursed');
      if (app.status !== 'PRE_DISB') throw Errors.invalidTransition(`Action is not allowed in status ${app.status}`);
      const view = this.view(applicationId, user);
      if (!view.allMet) {
        throw Errors.businessRule('Not all disbursement requirements are met', view.requirements.filter((r) => !r.met).map((r) => ({ field: r.code, issue: 'Not met' })));
      }
      const credit = this.credit.find(applicationId);
      if (!credit) throw Errors.internal('Credit assessment is missing');
      const applicant = this.applications.applicantOf(applicationId);
      const now = this.now();
      const year = now.getUTCFullYear();
      const nationalId = applicant.nationalId ?? '';

      const account = this.coreBanking.createLoanAccount({
        applicationId, nationalId, amount: credit.structureAmount, tenorMonths: credit.structureTenor, year,
      });
      if (!account.ok) throw Errors.adapter('CORE_BANKING', account.message);
      const record = this.cemtex.writeRecord({
        nationalId, loanAccountNo: account.loanAccountNo, amount: credit.structureAmount, year, sequence: this.repo.count() + 1,
      });
      if (!record.ok) throw Errors.adapter('CEMTEX', record.message);

      const row = {
        applicationId, loanAccountNo: account.loanAccountNo, cemtexRef: record.reference, cemtexRecord: record.record,
        amount: credit.structureAmount, tenorMonths: credit.structureTenor, disbursedBy: user.id, disbursedAt: now.toISOString(),
      };
      this.repo.insert(row);
      this.applications.changeStatus(app, 'DISBURSED', actorOf(user));
      this.tasks.completeFor(applicationId, ['DISBURSEMENT'], user.id);
      this.audit.record({
        entityType: 'DISBURSEMENT', entityId: applicationId, applicationId, action: 'DISBURSED', actorId: user.id,
        changes: `loanAccountNo: - -> ${account.loanAccountNo}\ncemtexRef: - -> ${record.reference}`,
      });
      this.notifications.notify(
        applicationId,
        'DISBURSED',
        `Your Fleksi Aktif loan ${app.applicationNo} has been disbursed to loan account ${account.loanAccountNo}.`,
      );
      return this.repo.find(applicationId) as DisbursementRow;
    });
  }
}
