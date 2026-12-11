/**
 * Implements: TC-14, API-20, API-21, API-22, API-23, API-24, API-25
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { ChecksController } from './checks.controller';
import { checkParams, eddCompleteBody, hitDecisionBody, rejectBody } from './checks.schema';

/** Mounted at /api/v1/applications/:id (mergeParams): /checks, /reject, /edd/... */
export function createChecksRouter(controller: ChecksController, authenticate: RequestHandler, upload: RequestHandler): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.get('/checks', validate({ params: idParams }), asyncHandler(controller.view));
  router.post('/checks/:checkType/retry', requireRole('SALES_SUPERVISOR', 'CREDIT_ANALYST'), validate({ params: checkParams }), asyncHandler(controller.retry));
  router.post('/checks/:checkType/decision', requireRole('CREDIT_ANALYST'), validate({ params: checkParams, body: hitDecisionBody }), asyncHandler(controller.decide));
  router.post('/reject', requireRole('CREDIT_ANALYST'), validate({ params: idParams, body: rejectBody }), asyncHandler(controller.reject));
  router.post('/edd/documents', requireRole('EDD_OFFICER'), upload, validate({ params: idParams }), asyncHandler(controller.uploadEdd));
  router.post('/edd/complete', requireRole('EDD_OFFICER'), validate({ params: idParams, body: eddCompleteBody }), asyncHandler(controller.completeEdd));
  return router;
}
