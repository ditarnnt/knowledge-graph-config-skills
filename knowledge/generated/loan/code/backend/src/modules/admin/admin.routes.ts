/**
 * Implements: TC-27, API-64
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, ok } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import type { DailyJob } from '../../scheduler/dailyJob';

/** Mounted at /api/v1/admin */
export function createAdminRouter(job: DailyJob, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.post('/jobs/daily', requireRole('BUSINESS_ADMIN'), asyncHandler((_req, res) => { ok(res, job.run()); }));
  return router;
}
