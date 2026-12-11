/**
 * Implements: TC-23, API-58, API-59
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { SearchController } from './search.controller';
import { exportQuery, searchQuery } from './search.schema';

const ROLES = [
  'SALES_OFFICER', 'SALES_SUPERVISOR', 'EDD_OFFICER', 'VERIFICATION_OFFICER', 'CREDIT_ANALYST', 'APPROVER',
  'LETTER_OFFICER', 'LETTER_TEAM_LEADER', 'DISBURSEMENT_OFFICER', 'BUSINESS_ADMIN', 'MONITORING_USER',
] as const;

/** Mounted at /api/v1/applications BEFORE the applications router so '/export' is not read as ':id'. */
export function createSearchRouter(controller: SearchController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.get('/export', requireRole(...ROLES), validate({ query: exportQuery }), asyncHandler(controller.exportCsv));
  router.get('/', requireRole(...ROLES), validate({ query: searchQuery }), asyncHandler(controller.search));
  return router;
}
