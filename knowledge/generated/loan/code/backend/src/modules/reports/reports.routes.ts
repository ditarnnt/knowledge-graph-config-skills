/**
 * Implements: TC-23, API-60, API-61, API-62
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { ReportsController } from './reports.controller';
import { codeParams, rangeBody, rangeQuery } from './reports.schema';

/** Mounted at /api/v1/reports */
export function createReportsRouter(controller: ReportsController, authenticate: RequestHandler): Router {
  const router = Router();
  const roles = requireRole('MONITORING_USER', 'BUSINESS_ADMIN', 'SALES_SUPERVISOR');
  router.use(authenticate, roles);
  router.get('/:code/export', validate({ params: codeParams, query: rangeQuery }), asyncHandler(controller.exportCsv));
  router.get('/:code', validate({ params: codeParams, query: rangeQuery }), asyncHandler(controller.get));
  router.post('/:code/refresh', validate({ params: codeParams, body: rangeBody }), asyncHandler(controller.refresh));
  return router;
}
