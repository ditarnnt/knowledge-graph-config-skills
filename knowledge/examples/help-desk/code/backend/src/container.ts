/**
 * Composition root: builds repositories -> services -> controllers by hand (constructor
 * injection, no DI framework). Tests and seed scripts reuse it with their own db/clock.
 */
import type { AppConfig } from './config/env';
import type { Logger } from './common/logger';
import type { Clock } from './common/types';
import { createTransactionRunner, type Database } from './db/connection';
import { AttachmentsController } from './modules/attachments/attachments.controller';
import { AttachmentsRepository } from './modules/attachments/attachments.repository';
import { AttachmentsService } from './modules/attachments/attachments.service';
import { AuditController } from './modules/audit/audit.controller';
import { AuditRepository } from './modules/audit/audit.repository';
import { AuditService } from './modules/audit/audit.service';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { CategoriesController } from './modules/categories/categories.controller';
import { CategoriesRepository } from './modules/categories/categories.repository';
import { CategoriesService } from './modules/categories/categories.service';
import { CommentsController } from './modules/comments/comments.controller';
import { CommentsRepository } from './modules/comments/comments.repository';
import { CommentsService } from './modules/comments/comments.service';
import { DashboardController } from './modules/dashboard/dashboard.controller';
import { DashboardRepository } from './modules/dashboard/dashboard.repository';
import { DashboardService } from './modules/dashboard/dashboard.service';
import { ParametersController } from './modules/parameters/parameters.controller';
import { ParametersRepository } from './modules/parameters/parameters.repository';
import { ParametersService } from './modules/parameters/parameters.service';
import { TicketsController } from './modules/tickets/tickets.controller';
import { TicketsRepository } from './modules/tickets/tickets.repository';
import { TicketsService } from './modules/tickets/tickets.service';
import { UsersController } from './modules/users/users.controller';
import { UsersRepository } from './modules/users/users.repository';
import { UsersService } from './modules/users/users.service';

export interface ContainerDeps {
  config: AppConfig;
  db: Database;
  logger: Logger;
  now: Clock;
}

export function buildContainer({ config, db, logger, now }: ContainerDeps) {
  const transaction = createTransactionRunner(db);

  const repositories = {
    users: new UsersRepository(db),
    categories: new CategoriesRepository(db),
    tickets: new TicketsRepository(db),
    comments: new CommentsRepository(db),
    attachments: new AttachmentsRepository(db),
    audit: new AuditRepository(db),
    parameters: new ParametersRepository(db),
    dashboard: new DashboardRepository(db),
  };

  const audit = new AuditService(repositories.audit, now);
  const parameters = new ParametersService(repositories.parameters, audit, transaction, now);
  const categories = new CategoriesService(repositories.categories, audit, transaction, now);
  const tickets = new TicketsService({
    tickets: repositories.tickets,
    users: repositories.users,
    categories,
    parameters,
    audit,
    transaction,
    now,
  });
  const services = {
    auth: new AuthService(repositories.users, { jwtSecret: config.jwtSecret, jwtExpiresIn: config.jwtExpiresIn }, logger),
    users: new UsersService(repositories.users),
    audit,
    parameters,
    categories,
    tickets,
    comments: new CommentsService(repositories.comments, tickets, audit, transaction, now),
    attachments: new AttachmentsService({
      repo: repositories.attachments,
      tickets,
      audit,
      transaction,
      now,
      uploadDir: config.uploadDir,
      allowedUploadTypes: config.allowedUploadTypes,
    }),
    dashboard: new DashboardService(repositories.dashboard, repositories.tickets, now),
  };

  const controllers = {
    auth: new AuthController(services.auth),
    users: new UsersController(services.users),
    audit: new AuditController(services.audit),
    parameters: new ParametersController(services.parameters),
    categories: new CategoriesController(services.categories),
    tickets: new TicketsController(services.tickets),
    comments: new CommentsController(services.comments),
    attachments: new AttachmentsController(services.attachments),
    dashboard: new DashboardController(services.dashboard),
  };

  return { repositories, services, controllers, transaction };
}

export type Container = ReturnType<typeof buildContainer>;
