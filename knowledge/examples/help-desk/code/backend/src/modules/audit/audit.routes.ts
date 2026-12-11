import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { AuditController } from './audit.controller';
import { listAuditEventsQuery } from './audit.schema';

/** Mounted at /api/v1/audit-events */
export function createAuditRouter(controller: AuditController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.get('/', requireRole('SUPERVISOR', 'ADMIN'), validate({ query: listAuditEventsQuery }), asyncHandler(controller.list));
  return router;
}
