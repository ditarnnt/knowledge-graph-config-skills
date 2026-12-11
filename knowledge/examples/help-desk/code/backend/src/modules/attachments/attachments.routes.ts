import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { AttachmentsController } from './attachments.controller';
import { attachmentDownloadParams, ticketAttachmentParams } from './attachments.schema';

/** Mounted at /api/v1/tickets/:ticketId/attachments */
export function createAttachmentsRouter(
  controller: AttachmentsController,
  authenticate: RequestHandler,
  upload: RequestHandler,
): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.get('/', validate({ params: ticketAttachmentParams }), asyncHandler(controller.list));
  router.post(
    '/',
    requireRole('REQUESTER', 'AGENT', 'SUPERVISOR'),
    validate({ params: ticketAttachmentParams }),
    upload,
    asyncHandler(controller.upload),
  );
  router.get('/:attachmentId/download', validate({ params: attachmentDownloadParams }), asyncHandler(controller.download));
  return router;
}
