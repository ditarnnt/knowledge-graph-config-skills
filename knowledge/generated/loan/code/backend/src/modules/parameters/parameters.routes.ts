/**
 * Implements: TC-22, API-51, API-52
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { ParametersController } from './parameters.controller';
import { parameterKeyParams, updateParameterBody } from './parameters.schema';

/** Mounted at /api/v1/parameters */
export function createParametersRouter(controller: ParametersController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.get('/', asyncHandler(controller.list));
  router.put(
    '/:key',
    requireRole('BUSINESS_ADMIN'),
    validate({ params: parameterKeyParams, body: updateParameterBody }),
    asyncHandler(controller.update),
  );
  return router;
}
