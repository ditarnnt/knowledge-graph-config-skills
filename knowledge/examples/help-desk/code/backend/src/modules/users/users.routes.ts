import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { UsersController } from './users.controller';
import { listUsersQuery } from './users.schema';

/** Mounted at /api/v1/users */
export function createUsersRouter(controller: UsersController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  // Supervisors need the agent list for (re)assignment; admins see the whole directory.
  router.get('/', requireRole('ADMIN', 'SUPERVISOR'), validate({ query: listUsersQuery }), asyncHandler(controller.list));
  return router;
}
