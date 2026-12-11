/**
 * Implements: TC-20, API-45
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { validate } from '../../common/middleware/validate';
import type { SimulationController } from './simulation.controller';
import { simulationQuery } from './simulation.schema';

/** Mounted at /api/v1/simulation */
export function createSimulationRouter(controller: SimulationController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.get('/', validate({ query: simulationQuery }), asyncHandler(controller.simulate));
  return router;
}
