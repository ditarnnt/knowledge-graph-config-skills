/**
 * Implements: TC-11, API-06, API-07, API-08, API-09
 */
import type { Request, Response } from 'express';
import { created, currentUser, ok, okPage, sendCsv, type IdParams } from '../../common/http';
import { Errors } from '../../common/errors';
import type { ListLeadsQuery } from './leads.schema';
import type { LeadsService } from './leads.service';

export class LeadsController {
  constructor(private readonly service: LeadsService) {}

  upload = (req: Request, res: Response): void => {
    if (!req.file) throw Errors.validation('A file is required', [{ field: 'file', issue: 'Required' }]);
    created(res, this.service.upload(req.file.originalname, req.file.buffer, currentUser(req)));
  };

  list = (req: Request, res: Response): void => {
    okPage(res, this.service.list(req.validated.query as ListLeadsQuery, currentUser(req)));
  };

  rejectedCsv = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    sendCsv(res, `rejected-leads-${id}.csv`, this.service.rejectedCsv(id, currentUser(req)));
  };

  startApplication = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    created(res, this.service.startApplication(id, currentUser(req)));
  };
}

export { ok };
