/**
 * Implements: TC-13, API-17, API-18, API-19
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { DocumentsController } from './documents.controller';
import { documentParams } from './documents.schema';

/** Mounted at /api/v1/applications/:id/documents (mergeParams) */
export function createDocumentsRouter(controller: DocumentsController, authenticate: RequestHandler, upload: RequestHandler): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.get('/', validate({ params: idParams }), asyncHandler(controller.list));
  router.post('/', requireRole('SALES_OFFICER'), upload, validate({ params: idParams }), asyncHandler(controller.upload));
  router.get('/:docId/download', validate({ params: documentParams }), asyncHandler(controller.download));
  return router;
}
