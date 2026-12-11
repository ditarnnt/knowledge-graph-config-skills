/**
 * Implements: TC-24, API-63
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { AuditController } from './audit.controller';
import { auditListQuery } from './audit.schema';

/** Mounted at /api/v1/audit-events */
export function createAuditRouter(controller: AuditController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.get('/', requireRole('BUSINESS_ADMIN', 'MONITORING_USER'), validate({ query: auditListQuery }), asyncHandler(controller.list));
  return router;
}
