/**
 * Implements: TC-20, API-46, API-47
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { RecontestController } from './recontest.controller';
import { decisionBody, startBody } from './recontest.schema';

/** Mounted at /api/v1/applications/:id/recontest (mergeParams) */
export function createRecontestRouter(controller: RecontestController, authenticate: RequestHandler): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.post('/', requireRole('SALES_SUPERVISOR', 'CREDIT_ANALYST'), validate({ params: idParams, body: startBody }), asyncHandler(controller.start));
  router.post('/decision', requireRole('APPROVER'), validate({ params: idParams, body: decisionBody }), asyncHandler(controller.decide));
  return router;
}
