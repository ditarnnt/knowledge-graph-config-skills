/**
 * Route table for /api/v1/tickets. Each line declares: path, allowed roles, validation, handler.
 * Static paths (/export, /next) are registered before /:id.
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { TicketsController } from './tickets.controller';
import { assignBody, createTicketBody, exportTicketsQuery, listTicketsQuery, transitionBody } from './tickets.schema';

export function createTicketsRouter(controller: TicketsController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', validate({ query: listTicketsQuery }), asyncHandler(controller.list));
  router.get('/export', requireRole('SUPERVISOR', 'ADMIN'), validate({ query: exportTicketsQuery }), asyncHandler(controller.exportCsv));
  router.post('/next', requireRole('AGENT'), asyncHandler(controller.pullNext));
  router.post('/', requireRole('REQUESTER'), validate({ body: createTicketBody }), asyncHandler(controller.create));
  router.get('/:id', validate({ params: idParams }), asyncHandler(controller.getById));
  router.get('/:id/history', validate({ params: idParams }), asyncHandler(controller.history));
  router.post(
    '/:id/transitions',
    requireRole('REQUESTER', 'AGENT', 'SUPERVISOR'),
    validate({ params: idParams, body: transitionBody }),
    asyncHandler(controller.transition),
  );
  router.post('/:id/assign', requireRole('SUPERVISOR'), validate({ params: idParams, body: assignBody }), asyncHandler(controller.assign));

  return router;
}
