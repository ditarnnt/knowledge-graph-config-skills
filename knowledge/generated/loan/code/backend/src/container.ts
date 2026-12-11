/**
 * Implements: TC-01, TC-25, LON-NF11, DEC-009, DEC-011
 * Composition root: builds repositories -> adapters -> services -> controllers by hand (constructor injection,
 * no DI framework). Every external system is a MOCK adapter registered here (SEC-14). Tests and the seed script
 * reuse it with their own database, clock and generators. Two services are late-bound because they depend on
 * each other (applications <-> checks, verification <-> credit, letters <-> offers).
 */
import { MockCemtexAdapter } from './adapters/mock/mockCemtex';
import { MockCheckAdapter } from './adapters/mock/mockCheck';
import { MockCoreBankingAdapter } from './adapters/mock/mockCoreBanking';
import { MockDirectoryAdapter } from './adapters/mock/mockDirectory';
import { MockInsuranceAdapter } from './adapters/mock/mockInsurance';
import { LocalFileStore } from './adapters/mock/localFileStore';
import { MockNotificationAdapter } from './adapters/mock/mockNotification';
import { MockScoringAdapter } from './adapters/mock/mockScoring';
import type { Logger } from './common/logger';
import { defaultGenerators } from './common/ids';
import type { Clock, Generators } from './common/types';
import type { AppConfig } from './config/env';
import { createTransactionRunner, type Database } from './db/connection';
import { ApplicationsController } from './modules/applications/applications.controller';
import { ApplicationsRepository } from './modules/applications/applications.repository';
import { ApplicationsService } from './modules/applications/applications.service';
import { ApprovalController } from './modules/approval/approval.controller';
import { ApprovalRepository } from './modules/approval/approval.repository';
import { ApprovalService } from './modules/approval/approval.service';
import { AuditController } from './modules/audit/audit.controller';
import { AuditRepository } from './modules/audit/audit.repository';
import { AuditService } from './modules/audit/audit.service';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { ChecksController } from './modules/checks/checks.controller';
import { ChecksRepository } from './modules/checks/checks.repository';
import { ChecksService } from './modules/checks/checks.service';
import { CreditController } from './modules/credit/credit.controller';
import { CreditRepository } from './modules/credit/credit.repository';
import { CreditService } from './modules/credit/credit.service';
import { DisbursementController } from './modules/disbursement/disbursement.controller';
import { DisbursementRepository } from './modules/disbursement/disbursement.repository';
import { DisbursementService } from './modules/disbursement/disbursement.service';
import { DocumentsController } from './modules/documents/documents.controller';
import { DocumentsRepository } from './modules/documents/documents.repository';
import { DocumentsService } from './modules/documents/documents.service';
import { LeadsController } from './modules/leads/leads.controller';
import { LeadsRepository } from './modules/leads/leads.repository';
import { LeadsService } from './modules/leads/leads.service';
import { LettersController } from './modules/letters/letters.controller';
import { LettersRepository } from './modules/letters/letters.repository';
import { LettersService } from './modules/letters/letters.service';
import { NotificationsController } from './modules/notifications/notifications.controller';
import { NotificationsRepository } from './modules/notifications/notifications.repository';
import { NotificationsService } from './modules/notifications/notifications.service';
import { OffersController } from './modules/offers/offers.controller';
import { OffersRepository } from './modules/offers/offers.repository';
import { OffersService } from './modules/offers/offers.service';
import { ParametersController } from './modules/parameters/parameters.controller';
import { ParametersRepository } from './modules/parameters/parameters.repository';
import { ParametersService } from './modules/parameters/parameters.service';
import { RecontestController } from './modules/recontest/recontest.controller';
import { RecontestRepository } from './modules/recontest/recontest.repository';
import { RecontestService } from './modules/recontest/recontest.service';
import { ReportsController } from './modules/reports/reports.controller';
import { ReportsRepository } from './modules/reports/reports.repository';
import { ReportsService } from './modules/reports/reports.service';
import { SearchController } from './modules/search/search.controller';
import { SearchRepository } from './modules/search/search.repository';
import { SearchService } from './modules/search/search.service';
import { SettingsController } from './modules/settings/settings.controller';
import { SettingsRepository } from './modules/settings/settings.repository';
import { SettingsService } from './modules/settings/settings.service';
import { SimulationController } from './modules/simulation/simulation.controller';
import { SimulationService } from './modules/simulation/simulation.service';
import { TasksController } from './modules/tasks/tasks.controller';
import { TasksRepository } from './modules/tasks/tasks.repository';
import { TasksService } from './modules/tasks/tasks.service';
import { UsersController } from './modules/users/users.controller';
import { UsersRepository } from './modules/users/users.repository';
import { UsersService } from './modules/users/users.service';
import { VerificationController } from './modules/verification/verification.controller';
import { VerificationRepository } from './modules/verification/verification.repository';
import { VerificationService } from './modules/verification/verification.service';
import { DailyJob } from './scheduler/dailyJob';

export interface ContainerDeps {
  config: AppConfig;
  db: Database;
  logger: Logger;
  now: Clock;
  generators?: Generators;
}

export function buildContainer({ config, db, logger, now, generators = defaultGenerators }: ContainerDeps) {
  const transaction = createTransactionRunner(db);

  const repositories = {
    users: new UsersRepository(db),
    audit: new AuditRepository(db),
    parameters: new ParametersRepository(db),
    settings: new SettingsRepository(db),
    leads: new LeadsRepository(db),
    applications: new ApplicationsRepository(db),
    documents: new DocumentsRepository(db),
    checks: new ChecksRepository(db),
    verification: new VerificationRepository(db),
    credit: new CreditRepository(db),
    approval: new ApprovalRepository(db),
    letters: new LettersRepository(db),
    offers: new OffersRepository(db),
    disbursement: new DisbursementRepository(db),
    notifications: new NotificationsRepository(db),
    recontest: new RecontestRepository(db),
    tasks: new TasksRepository(db),
    search: new SearchRepository(db),
    reports: new ReportsRepository(db),
  };

  // Mock adapters - the only implementation of every port in the POC (DEC-011).
  const adapters = {
    directory: new MockDirectoryAdapter(repositories.users),
    check: new MockCheckAdapter(),
    scoring: new MockScoringAdapter(),
    coreBanking: new MockCoreBankingAdapter(),
    cemtex: new MockCemtexAdapter(),
    insurance: new MockInsuranceAdapter(),
    notification: new MockNotificationAdapter(repositories.notifications, now),
    files: new LocalFileStore(config.uploadDir),
  };

  const audit = new AuditService(repositories.audit, now);
  const parameters = new ParametersService(repositories.parameters, audit, transaction, now);
  const settings = new SettingsService(repositories.settings, audit, transaction);
  const tasks = new TasksService(repositories.tasks, repositories.users, parameters, audit, transaction, now, config.tzOffsetHours);
  const applications = new ApplicationsService(repositories.applications, repositories.documents, parameters, tasks, audit, transaction, now);
  const documents = new DocumentsService(repositories.documents, applications, adapters.files, audit, transaction, now);
  const verification = new VerificationService(repositories.verification, repositories.settings, applications, repositories.applications, tasks, audit, transaction, now);
  const checks = new ChecksService(repositories.checks, adapters.check, applications, documents, verification, tasks, parameters, audit, transaction, now);
  const credit = new CreditService(repositories.credit, adapters.scoring, applications, parameters, tasks, audit, transaction, now);
  const notifications = new NotificationsService(repositories.notifications, adapters.notification, applications);
  const letters = new LettersService(repositories.letters, repositories.credit, applications, tasks, adapters.insurance, audit, transaction, now);
  const offers = new OffersService(
    repositories.offers, repositories.credit, applications, letters, notifications, parameters, tasks, audit, transaction, now, generators, config.publicBaseUrl,
  );
  const approval = new ApprovalService(repositories.approval, applications, repositories.applications, credit, letters, tasks, audit, transaction, now);
  const disbursement = new DisbursementService(
    repositories.disbursement, repositories.settings, repositories.letters, repositories.offers, repositories.credit,
    adapters.coreBanking, adapters.cemtex, applications, notifications, tasks, audit, transaction, now,
  );
  const recontest = new RecontestService(repositories.recontest, applications, approval, checks, verification, credit, parameters, tasks, audit, transaction, now);
  const reports = new ReportsService(repositories.reports, repositories.tasks, parameters, transaction, now, config.tzOffsetHours);
  const search = new SearchService(repositories.search);
  const simulation = new SimulationService(parameters);
  const auth = new AuthService(adapters.directory, repositories.users, parameters, config.jwtSecret, logger);
  const users = new UsersService(repositories.users, audit, transaction, now);
  const leads = new LeadsService(repositories.leads, applications, audit, transaction, now);

  // Late binding of the circular dependencies.
  applications.checks = checks;
  verification.credit = credit;
  letters.offers = offers;

  const dailyJob = new DailyJob(offers, reports, logger, config.tzOffsetHours);

  const services = {
    auth, users, audit, parameters, settings, tasks, leads, applications, documents, checks, verification, credit,
    approval, letters, offers, disbursement, notifications, recontest, reports, search, simulation,
  };

  const controllers = {
    auth: new AuthController(auth),
    users: new UsersController(users),
    audit: new AuditController(audit),
    parameters: new ParametersController(parameters),
    settings: new SettingsController(settings),
    tasks: new TasksController(tasks),
    leads: new LeadsController(leads),
    applications: new ApplicationsController(applications, audit),
    documents: new DocumentsController(documents),
    checks: new ChecksController(checks),
    verification: new VerificationController(verification),
    credit: new CreditController(credit),
    approval: new ApprovalController(approval),
    letters: new LettersController(letters),
    offers: new OffersController(offers),
    disbursement: new DisbursementController(disbursement),
    notifications: new NotificationsController(notifications),
    recontest: new RecontestController(recontest),
    reports: new ReportsController(reports),
    search: new SearchController(search),
    simulation: new SimulationController(simulation),
  };

  return { repositories, adapters, services, controllers, dailyJob, transaction, generators };
}

export type Container = ReturnType<typeof buildContainer>;
