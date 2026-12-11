/**
 * Implements: TC-16, API-36
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { ApprovalController } from './approval.controller';
import { approvalBody } from './approval.schema';

/** Mounted at /api/v1/applications/:id/approval (mergeParams) */
export function createApprovalRouter(controller: ApprovalController, authenticate: RequestHandler): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.post('/decision', requireRole('APPROVER'), validate({ params: idParams, body: approvalBody }), asyncHandler(controller.decide));
  return router;
}
