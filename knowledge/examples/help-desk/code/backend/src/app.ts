/**
 * Express application factory. `createApp(deps)` wires middleware and routers but never
 * calls `listen()` - server.ts does that, and integration tests use supertest directly.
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
import { singleFileUpload } from './common/middleware/upload';
import type { Clock } from './common/types';
import { buildContainer, type Container } from './container';
import type { Database } from './db/connection';
import { createAttachmentsRouter } from './modules/attachments/attachments.routes';
import { createAuditRouter } from './modules/audit/audit.routes';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createCategoriesRouter } from './modules/categories/categories.routes';
import { createCommentsRouter } from './modules/comments/comments.routes';
import { createDashboardRouter } from './modules/dashboard/dashboard.routes';
import { createParametersRouter } from './modules/parameters/parameters.routes';
import { createTicketsRouter } from './modules/tickets/tickets.routes';
import { createUsersRouter } from './modules/users/users.routes';

export const API_BASE_PATH = '/api/v1';

export interface AppDeps {
  config: AppConfig;
  db: Database;
  logger?: Logger;
  /** Injectable clock (tests freeze or advance time). */
  now?: Clock;
}

export interface AppInstance {
  app: Express;
  container: Container;
}

export function createAppWithContainer(deps: AppDeps): AppInstance {
  const logger = deps.logger ?? createLogger(deps.config.logLevel);
  const now = deps.now ?? (() => new Date());
  const container = buildContainer({ config: deps.config, db: deps.db, logger, now });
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
  const upload = singleFileUpload({
    uploadDir: deps.config.uploadDir,
    maxUploadBytes: deps.config.maxUploadBytes,
    allowedUploadTypes: deps.config.allowedUploadTypes,
  });

  const api = express.Router();
  api.get('/health', (_req, res) => {
    deps.db.prepare('SELECT 1').get();
    ok(res, { status: 'ok', time: now().toISOString() });
  });
  api.use('/auth', createAuthRouter(controllers.auth, auth));
  api.use('/users', createUsersRouter(controllers.users, auth));
  api.use('/categories', createCategoriesRouter(controllers.categories, auth));
  api.use('/tickets/:ticketId/comments', createCommentsRouter(controllers.comments, auth));
  api.use('/tickets/:ticketId/attachments', createAttachmentsRouter(controllers.attachments, auth, upload));
  api.use('/tickets', createTicketsRouter(controllers.tickets, auth));
  api.use('/dashboard', createDashboardRouter(controllers.dashboard, auth));
  api.use('/audit-events', createAuditRouter(controllers.audit, auth));
  api.use('/system-parameters', createParametersRouter(controllers.parameters, auth));

  app.use(API_BASE_PATH, api);
  app.use(notFound());
  app.use(errorHandler(logger));

  return { app, container };
}

export function createApp(deps: AppDeps): Express {
  return createAppWithContainer(deps).app;
}
