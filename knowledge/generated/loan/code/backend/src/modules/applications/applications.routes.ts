/**
 * Implements: TC-12, API-10, API-11, API-12, API-13, API-14, API-15, API-16
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams, paginationQuery } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import { z } from 'zod';
import type { ApplicationsController } from './applications.controller';
import { applicantBody, reviewBody } from './applications.schema';

const auditQuery = z.object({ ...paginationQuery });

/** Mounted at /api/v1/applications (after the search router, which owns GET / and GET /export) */
export function createApplicationsRouter(controller: ApplicationsController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.post('/', requireRole('SALES_OFFICER'), asyncHandler(controller.create));
  router.get('/:id', validate({ params: idParams }), asyncHandler(controller.getById));
  router.put('/:id', requireRole('SALES_OFFICER'), validate({ params: idParams, body: applicantBody }), asyncHandler(controller.update));
  router.post('/:id/submit', requireRole('SALES_OFFICER'), validate({ params: idParams }), asyncHandler(controller.submit));
  router.post('/:id/review', requireRole('SALES_SUPERVISOR'), validate({ params: idParams, body: reviewBody }), asyncHandler(controller.review));
  router.get('/:id/history', validate({ params: idParams }), asyncHandler(controller.history));
  router.get('/:id/audit', validate({ params: idParams, query: auditQuery }), asyncHandler(controller.auditTab));
  return router;
}
