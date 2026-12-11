/**
 * Implements: TC-01, TC-08, LON-NF03, LON-NF07, API-01, SEC-01, SEC-07, SEC-10
 * Express application factory. `createApp(deps)` wires middleware and routers but never calls `listen()` -
 * server.ts does that and integration tests use supertest directly.
 *
 * Middleware order: security headers -> CORS -> requestId -> access log -> JSON body ->
 * routers (authenticate -> requireRole -> validate -> controller) -> notFound -> errorHandler
 */
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { AppConfig } from './config/env';
import { ok } from './common/http';
import { createLogger, type Logger } from './common/logger';
import { authenticate } from './common/middleware/authenticate';
import { errorHandler } from './common/middleware/errorHandler';
import { notFound } from './common/middleware/notFound';
import { REQUEST_ID_HEADER, requestId } from './common/middleware/requestId';
import { requestLogger } from './common/middleware/requestLogger';
import { documentUpload, leadFileUpload } from './common/middleware/upload';
import type { Clock, Generators } from './common/types';
import { buildContainer, type Container } from './container';
import type { Database } from './db/connection';
import { createAdminRouter } from './modules/admin/admin.routes';
import { createApplicationsRouter } from './modules/applications/applications.routes';
import { createApprovalRouter } from './modules/approval/approval.routes';
import { createAuditRouter } from './modules/audit/audit.routes';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createChecksRouter } from './modules/checks/checks.routes';
import { createCreditRouter } from './modules/credit/credit.routes';
import { createDisbursementRouter } from './modules/disbursement/disbursement.routes';
import { createDocumentsRouter } from './modules/documents/documents.routes';
import { createLeadsRouter } from './modules/leads/leads.routes';
import { createApplicationLettersRouter, createLettersRouter } from './modules/letters/letters.routes';
import { createNotificationsRouter } from './modules/notifications/notifications.routes';
import { createOffersRouter } from './modules/offers/offers.routes';
import { createParametersRouter } from './modules/parameters/parameters.routes';
import { createRecontestRouter } from './modules/recontest/recontest.routes';
import { createReportsRouter } from './modules/reports/reports.routes';
import { createSearchRouter } from './modules/search/search.routes';
import { createSettingsRouter } from './modules/settings/settings.routes';
import { createSimulationRouter } from './modules/simulation/simulation.routes';
import { createTasksRouter } from './modules/tasks/tasks.routes';
import { createUsersRouter } from './modules/users/users.routes';
import { createVerificationRouter } from './modules/verification/verification.routes';

export const API_BASE_PATH = '/api/v1';

export interface AppDeps {
  config: AppConfig;
  db: Database;
  logger?: Logger;
  /** Injectable clock (tests freeze or advance time). */
  now?: Clock;
  /** Injectable token / file-name generators (tests make them deterministic). */
  generators?: Generators;
}

export interface AppInstance {
  app: Express;
  container: Container;
}

export function createAppWithContainer(deps: AppDeps): AppInstance {
  const logger = deps.logger ?? createLogger(deps.config.logLevel);
  const now = deps.now ?? (() => new Date());
  const container = buildContainer({ config: deps.config, db: deps.db, logger, now, generators: deps.generators });
  const { controllers, services } = container;

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);
  app.use(helmet());
  app.use(cors({ origin: deps.config.corsOrigin, exposedHeaders: [REQUEST_ID_HEADER, 'Content-Disposition'] }));
  app.use(requestId(logger));
  app.use(requestLogger());
  app.use(express.json({ limit: '100kb' }));

  const auth = authenticate(services.auth.verifyToken);
  const generators = deps.generators ?? container.generators;
  const upload = documentUpload({
    uploadDir: deps.config.uploadDir,
    maxBytes: () => services.parameters.int('MAX_UPLOAD_MB') * 1024 * 1024,
    generators,
  });
  const leadFile = leadFileUpload();

  const api = express.Router();
  api.get('/health', (_req, res) => {
    deps.db.prepare('SELECT 1').get();
    ok(res, { status: 'ok', time: now().toISOString() });
  });
  api.use('/auth', createAuthRouter(controllers.auth, auth));
  api.use('/users', createUsersRouter(controllers.users, auth));
  api.use(createLeadsRouter(controllers.leads, auth, leadFile));
  // Search owns GET /applications and GET /applications/export, so it is mounted before the :id routes.
  api.use('/applications', createSearchRouter(controllers.search, auth));
  api.use('/applications/:id/documents', createDocumentsRouter(controllers.documents, auth, upload));
  api.use('/applications/:id/credit', createCreditRouter(controllers.credit, auth));
  api.use('/applications/:id/verification', createVerificationRouter(controllers.verification, auth));
  api.use('/applications/:id/approval', createApprovalRouter(controllers.approval, auth));
  api.use('/applications/:id/letters', createApplicationLettersRouter(controllers.letters, auth));
  api.use('/applications/:id/disbursement', createDisbursementRouter(controllers.disbursement, auth));
  api.use('/applications/:id/notifications', createNotificationsRouter(controllers.notifications, auth));
  api.use('/applications/:id/recontest', createRecontestRouter(controllers.recontest, auth));
  api.use('/applications/:id', createChecksRouter(controllers.checks, auth, upload));
  api.use('/applications', createApplicationsRouter(controllers.applications, auth));
  api.use('/letters', createLettersRouter(controllers.letters, auth));
  api.use('/offers', createOffersRouter(controllers.offers));
  api.use('/simulation', createSimulationRouter(controllers.simulation, auth));
  api.use('/tasks', createTasksRouter(controllers.tasks, auth));
  api.use('/parameters', createParametersRouter(controllers.parameters, auth));
  api.use('/settings', createSettingsRouter(controllers.settings, auth));
  api.use('/reports', createReportsRouter(controllers.reports, auth));
  api.use('/audit-events', createAuditRouter(controllers.audit, auth));
  api.use('/admin', createAdminRouter(container.dailyJob, auth));

  app.use(API_BASE_PATH, api);
  app.use(notFound());
  app.use(errorHandler(logger));

  return { app, container };
}

export function createApp(deps: AppDeps): Express {
  return createAppWithContainer(deps).app;
}
