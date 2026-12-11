/**
 * Implements: TC-16, API-30, API-31, API-32, API-33, API-34, API-35
 */
import type { Request, Response } from 'express';
import { currentUser, ok, type IdParams } from '../../common/http';
import type { CreditRejectBody, LimitBody, StructureBody } from './credit.schema';
import type { CreditService } from './credit.service';

export class CreditController {
  constructor(private readonly service: CreditService) {}

  view = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.view(id, currentUser(req)));
  };

  retryScore = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.retryScore(id, currentUser(req)));
  };

  adjustLimit = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    const body = req.validated.body as LimitBody;
    ok(res, this.service.adjustLimit(id, body.limit, body.reason, currentUser(req)));
  };

  adjustStructure = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    const body = req.validated.body as StructureBody;
    ok(res, this.service.adjustStructure(id, body.amount, body.tenor, body.reason, currentUser(req)));
  };

  sendToApproval = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.sendToApproval(id, currentUser(req)));
  };

  reject = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    const body = req.validated.body as CreditRejectBody;
    this.service.reject(id, body.reason, currentUser(req));
    ok(res, { applicationId: id, status: 'REJECTED' });
  };
}
