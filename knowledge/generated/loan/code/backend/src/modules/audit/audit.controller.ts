/**
 * Implements: TC-24, API-63
 * (The per-application audit tab, API-16, is served by the applications router through this service.)
 */
import type { Request, Response } from 'express';
import { okPage } from '../../common/http';
import type { AuditListQuery } from './audit.schema';
import type { AuditService } from './audit.service';

export class AuditController {
  constructor(private readonly service: AuditService) {}

  list = (req: Request, res: Response): void => {
    const q = req.validated.query as AuditListQuery;
    const to = q.to && q.to.length === 10 ? `${q.to}T23:59:59.999Z` : q.to;
    okPage(res, this.service.list({ entityType: q.entityType, action: q.action, actorId: q.actorId, from: q.from, to }, q));
  };
}
