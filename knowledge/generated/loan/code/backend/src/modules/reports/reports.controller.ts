/**
 * Implements: TC-23, API-60, API-61, API-62
 */
import type { Request, Response } from 'express';
import { currentUser, ok, sendCsv } from '../../common/http';
import type { CodeParams, RangeQuery } from './reports.schema';
import type { ReportsService } from './reports.service';

export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  get = (req: Request, res: Response): void => {
    const { code } = req.validated.params as CodeParams;
    const q = req.validated.query as RangeQuery;
    ok(res, this.service.get(code, q.from, q.to, currentUser(req)));
  };

  refresh = (req: Request, res: Response): void => {
    const { code } = req.validated.params as CodeParams;
    const b = req.validated.body as RangeQuery;
    ok(res, this.service.refresh(code, b.from, b.to, currentUser(req)));
  };

  exportCsv = (req: Request, res: Response): void => {
    const { code } = req.validated.params as CodeParams;
    const q = req.validated.query as RangeQuery;
    sendCsv(res, `${code}.csv`, this.service.exportCsv(code, q.from, q.to, currentUser(req)));
  };
}
