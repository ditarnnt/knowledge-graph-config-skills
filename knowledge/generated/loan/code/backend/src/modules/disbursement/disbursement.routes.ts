/**
 * Implements: TC-19, API-41, API-42, API-43
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { DisbursementController } from './disbursement.controller';
import { copParams } from './disbursement.schema';

/** Mounted at /api/v1/applications/:id/disbursement (mergeParams) */
export function createDisbursementRouter(controller: DisbursementController, authenticate: RequestHandler): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.get('/', validate({ params: idParams }), asyncHandler(controller.view));
  router.put('/cop/:itemId', requireRole('DISBURSEMENT_OFFICER'), validate({ params: copParams }), asyncHandler(controller.tick));
  router.post('/', requireRole('DISBURSEMENT_OFFICER'), validate({ params: idParams }), asyncHandler(controller.disburse));
  return router;
}
