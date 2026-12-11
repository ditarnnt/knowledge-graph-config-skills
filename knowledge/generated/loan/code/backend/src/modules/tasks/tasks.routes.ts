/**
 * Implements: TC-21, API-48, API-49, API-50
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { Role } from '../../common/types';
import type { TasksController } from './tasks.controller';
import { listTasksQuery, reassignBody } from './tasks.schema';

const WORKING_ROLES: Role[] = [
  'SALES_SUPERVISOR', 'EDD_OFFICER', 'VERIFICATION_OFFICER', 'CREDIT_ANALYST', 'APPROVER',
  'LETTER_OFFICER', 'LETTER_TEAM_LEADER', 'DISBURSEMENT_OFFICER',
];

/** Mounted at /api/v1/tasks */
export function createTasksRouter(controller: TasksController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.get('/', requireRole(...WORKING_ROLES), validate({ query: listTasksQuery }), asyncHandler(controller.list));
  router.post('/next', requireRole(...WORKING_ROLES), asyncHandler(controller.next));
  router.post('/:id/reassign', requireRole('SALES_SUPERVISOR'), validate({ params: idParams, body: reassignBody }), asyncHandler(controller.reassign));
  return router;
}
