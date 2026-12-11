/**
 * Implements: TC-11, API-06, API-07, API-08, API-09
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { LeadsController } from './leads.controller';
import { listLeadsQuery } from './leads.schema';

/** Mounted at /api/v1 (paths: /leads..., /lead-uploads/:id/rejected.csv). authenticate is per route so public paths mounted later are not caught. */
export function createLeadsRouter(controller: LeadsController, authenticate: RequestHandler, leadFile: RequestHandler): Router {
  const router = Router();
  router.post('/leads/upload', authenticate, requireRole('SALES_OFFICER'), leadFile, asyncHandler(controller.upload));
  router.get('/leads', authenticate, requireRole('SALES_OFFICER', 'SALES_SUPERVISOR'), validate({ query: listLeadsQuery }), asyncHandler(controller.list));
  router.get('/lead-uploads/:id/rejected.csv', authenticate, requireRole('SALES_OFFICER', 'SALES_SUPERVISOR'), validate({ params: idParams }), asyncHandler(controller.rejectedCsv));
  router.post('/leads/:id/start-application', authenticate, requireRole('SALES_OFFICER'), validate({ params: idParams }), asyncHandler(controller.startApplication));
  return router;
}
