/**
 * Implements: TC-19, API-44
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { validate } from '../../common/middleware/validate';
import type { NotificationsController } from './notifications.controller';

/** Mounted at /api/v1/applications/:id/notifications (mergeParams) */
export function createNotificationsRouter(controller: NotificationsController, authenticate: RequestHandler): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.get('/', validate({ params: idParams }), asyncHandler(controller.list));
  return router;
}
