import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import type { DashboardController } from './dashboard.controller';

/** Mounted at /api/v1/dashboard */
export function createDashboardRouter(controller: DashboardController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.get('/summary', requireRole('SUPERVISOR', 'ADMIN'), asyncHandler(controller.summary));
  return router;
}
