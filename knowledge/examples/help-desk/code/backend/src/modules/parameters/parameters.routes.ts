import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { ParametersController } from './parameters.controller';
import { parameterKeyParams, updateParameterBody } from './parameters.schema';

/** Mounted at /api/v1/system-parameters */
export function createParametersRouter(controller: ParametersController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.get('/', requireRole('ADMIN', 'SUPERVISOR'), asyncHandler(controller.list));
  router.put(
    '/:key',
    requireRole('ADMIN'),
    validate({ params: parameterKeyParams, body: updateParameterBody }),
    asyncHandler(controller.update),
  );
  return router;
}
