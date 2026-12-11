/**
 * Implements: TC-22, API-53, API-54, API-55, API-56, API-57
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { SettingsController } from './settings.controller';
import { addCopBody, strategyBody, strategyParams, updateCopBody } from './settings.schema';

/** Mounted at /api/v1/settings */
export function createSettingsRouter(controller: SettingsController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate, requireRole('BUSINESS_ADMIN'));
  router.get('/verification-strategy', asyncHandler(controller.strategy));
  router.put('/verification-strategy/:type', validate({ params: strategyParams, body: strategyBody }), asyncHandler(controller.updateStrategy));
  router.get('/cop-items', asyncHandler(controller.copItems));
  router.post('/cop-items', validate({ body: addCopBody }), asyncHandler(controller.addCop));
  router.patch('/cop-items/:id', validate({ params: idParams, body: updateCopBody }), asyncHandler(controller.updateCop));
  return router;
}
