/**
 * Implements: TC-20, API-46, API-47
 */
import type { Request, Response } from 'express';
import { currentUser, ok, type IdParams } from '../../common/http';
import type { DecisionBody, StartBody } from './recontest.schema';
import type { RecontestService } from './recontest.service';

export class RecontestController {
  constructor(private readonly service: RecontestService) {}

  start = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.start(id, (req.validated.body as StartBody).reason, currentUser(req)));
  };

  decide = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    const body = req.validated.body as DecisionBody;
    ok(res, this.service.decide(id, body.outcome, body.note, currentUser(req)));
  };
}
