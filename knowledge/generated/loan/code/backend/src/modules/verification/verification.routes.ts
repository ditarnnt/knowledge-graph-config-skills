/**
 * Implements: TC-15, API-26, API-27, API-28, API-29
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { VerificationController } from './verification.controller';
import { finaliseBody, optionalBody, recordBody, verificationParams } from './verification.schema';

/** Mounted at /api/v1/applications/:id/verification (mergeParams) */
export function createVerificationRouter(controller: VerificationController, authenticate: RequestHandler): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.get('/', validate({ params: idParams }), asyncHandler(controller.view));
  router.post('/optional', requireRole('VERIFICATION_OFFICER'), validate({ params: idParams, body: optionalBody }), asyncHandler(controller.addOptional));
  router.post('/finalise', requireRole('CREDIT_ANALYST'), validate({ params: idParams, body: finaliseBody }), asyncHandler(controller.finalise));
  router.put('/:type', requireRole('VERIFICATION_OFFICER'), validate({ params: verificationParams, body: recordBody }), asyncHandler(controller.record));
  return router;
}
