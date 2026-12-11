/**
 * Implements: TC-16, API-36
 */
import type { Request, Response } from 'express';
import { currentUser, ok, type IdParams } from '../../common/http';
import type { ApprovalBody } from './approval.schema';
import type { ApprovalService } from './approval.service';

export class ApprovalController {
  constructor(private readonly service: ApprovalService) {}

  decide = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    const body = req.validated.body as ApprovalBody;
    ok(res, this.service.decide(id, body.decision, body.note, currentUser(req)));
  };
}
