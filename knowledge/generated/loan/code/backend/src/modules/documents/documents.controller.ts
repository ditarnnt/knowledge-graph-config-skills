/**
 * Implements: TC-13, API-17, API-18, API-19
 */
import type { Request, Response } from 'express';
import { Errors } from '../../common/errors';
import { created, currentUser, ok, type IdParams } from '../../common/http';
import type { DocumentParams } from './documents.schema';
import type { DocumentsService } from './documents.service';

export class DocumentsController {
  constructor(private readonly service: DocumentsService) {}

  list = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.list(id, currentUser(req)));
  };

  upload = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    if (!req.file) throw Errors.validation('A file is required', [{ field: 'file', issue: 'Required' }]);
    created(res, this.service.upload(id, (req.body as { docType?: string }).docType, req.file, currentUser(req)));
  };

  download = (req: Request, res: Response): void => {
    const { id, docId } = req.validated.params as DocumentParams;
    const file = this.service.download(id, docId, currentUser(req));
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.fileName)}"`);
    res.status(200).send(file.content);
  };
}
