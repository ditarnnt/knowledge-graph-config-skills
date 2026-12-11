/** HTTP adapter for the audit trail (read-only). */
import type { Request, Response } from 'express';
import { okPage } from '../../common/http';
import type { ListAuditEventsQuery } from './audit.schema';
import type { AuditService } from './audit.service';

export class AuditController {
  constructor(private readonly service: AuditService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const query = req.validated.query as ListAuditEventsQuery;
    okPage(res, await this.service.list(query));
  };
}
