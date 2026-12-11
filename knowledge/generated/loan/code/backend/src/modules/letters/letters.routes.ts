/**
 * Implements: TC-17, API-37, API-38
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { LettersController } from './letters.controller';
import { letterReviewBody } from './letters.schema';

/** API-37 is mounted at /api/v1/applications/:id/letters (mergeParams). */
export function createApplicationLettersRouter(controller: LettersController, authenticate: RequestHandler): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.get('/', validate({ params: idParams }), asyncHandler(controller.list));
  return router;
}

/** API-38 is mounted at /api/v1/letters. */
export function createLettersRouter(controller: LettersController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.post('/:id/review', requireRole('LETTER_OFFICER', 'LETTER_TEAM_LEADER'), validate({ params: idParams, body: letterReviewBody }), asyncHandler(controller.review));
  return router;
}
