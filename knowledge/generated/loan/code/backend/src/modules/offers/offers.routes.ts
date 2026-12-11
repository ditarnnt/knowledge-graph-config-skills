/**
 * Implements: TC-18, API-39, API-40
 */
import { Router } from 'express';
import { asyncHandler } from '../../common/http';
import { validate } from '../../common/middleware/validate';
import type { OffersController } from './offers.controller';
import { answerBody, tokenParams } from './offers.schema';

/** Mounted at /api/v1/offers - PUBLIC: the one-time token is the credential (SEC-12). */
export function createOffersRouter(controller: OffersController): Router {
  const router = Router();
  router.get('/:token', validate({ params: tokenParams }), asyncHandler(controller.summary));
  router.post('/:token/answer', validate({ params: tokenParams, body: answerBody }), asyncHandler(controller.answer));
  return router;
}
