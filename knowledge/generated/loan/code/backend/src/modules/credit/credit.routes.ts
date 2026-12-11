/**
 * Implements: TC-16, API-30, API-31, API-32, API-33, API-34, API-35
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { CreditController } from './credit.controller';
import { creditRejectBody, limitBody, structureBody } from './credit.schema';

/** Mounted at /api/v1/applications/:id/credit (mergeParams) */
export function createCreditRouter(controller: CreditController, authenticate: RequestHandler): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.get('/', validate({ params: idParams }), asyncHandler(controller.view));
  router.post('/score/retry', requireRole('CREDIT_ANALYST'), validate({ params: idParams }), asyncHandler(controller.retryScore));
  router.post('/limit', requireRole('CREDIT_ANALYST'), validate({ params: idParams, body: limitBody }), asyncHandler(controller.adjustLimit));
  router.post('/structure', requireRole('CREDIT_ANALYST'), validate({ params: idParams, body: structureBody }), asyncHandler(controller.adjustStructure));
  router.post('/send-to-approval', requireRole('CREDIT_ANALYST'), validate({ params: idParams }), asyncHandler(controller.sendToApproval));
  router.post('/reject', requireRole('CREDIT_ANALYST'), validate({ params: idParams, body: creditRejectBody }), asyncHandler(controller.reject));
  return router;
}
