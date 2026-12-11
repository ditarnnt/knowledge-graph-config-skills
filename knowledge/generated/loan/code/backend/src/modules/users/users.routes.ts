/**
 * Implements: TC-10, API-04, API-05
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { UsersController } from './users.controller';
import { listUsersQuery, updateUserBody } from './users.schema';

/** Mounted at /api/v1/users */
export function createUsersRouter(controller: UsersController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.get('/', requireRole('USER_ADMIN', 'SALES_SUPERVISOR'), validate({ query: listUsersQuery }), asyncHandler(controller.list));
  router.patch('/:id', requireRole('USER_ADMIN'), validate({ params: idParams, body: updateUserBody }), asyncHandler(controller.update));
  return router;
}
