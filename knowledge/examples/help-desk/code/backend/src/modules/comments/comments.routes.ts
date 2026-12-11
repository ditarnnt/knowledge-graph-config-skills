import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { CommentsController } from './comments.controller';
import { createCommentBody, ticketIdParams } from './comments.schema';

/** Mounted at /api/v1/tickets/:ticketId/comments (mergeParams exposes :ticketId). */
export function createCommentsRouter(controller: CommentsController, authenticate: RequestHandler): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.get('/', validate({ params: ticketIdParams }), asyncHandler(controller.list));
  router.post(
    '/',
    requireRole('REQUESTER', 'AGENT', 'SUPERVISOR'),
    validate({ params: ticketIdParams, body: createCommentBody }),
    asyncHandler(controller.add),
  );
  return router;
}
