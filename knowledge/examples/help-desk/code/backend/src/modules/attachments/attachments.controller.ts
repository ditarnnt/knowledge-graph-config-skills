import { existsSync } from 'node:fs';
import type { Request, Response } from 'express';
import { Errors } from '../../common/errors';
import { created, currentUser, ok } from '../../common/http';
import type { AttachmentDownloadParams, TicketAttachmentParams } from './attachments.schema';
import type { AttachmentsService } from './attachments.service';

export class AttachmentsController {
  constructor(private readonly service: AttachmentsService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const { ticketId } = req.validated.params as TicketAttachmentParams;
    ok(res, await this.service.list(ticketId, currentUser(req)));
  };

  upload = async (req: Request, res: Response): Promise<void> => {
    const { ticketId } = req.validated.params as TicketAttachmentParams;
    const file = req.file!; // guaranteed by the singleFileUpload middleware
    const attachment = await this.service.add(
      ticketId,
      {
        originalName: file.originalname,
        storedName: file.filename,
        absolutePath: file.path,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      },
      currentUser(req),
    );
    created(res, attachment);
  };

  /** Binary download - not wrapped in the JSON envelope. */
  download = async (req: Request, res: Response): Promise<void> => {
    const { ticketId, attachmentId } = req.validated.params as AttachmentDownloadParams;
    const file = await this.service.getDownload(ticketId, attachmentId, currentUser(req));
    if (!existsSync(file.absolutePath)) throw Errors.notFound('Attachment file', attachmentId);
    res.setHeader('Content-Type', file.mimeType);
    res.download(file.absolutePath, file.originalName);
  };
}
