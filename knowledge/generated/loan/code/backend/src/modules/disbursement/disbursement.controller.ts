/**
 * Implements: TC-19, API-41, API-42, API-43
 */
import type { Request, Response } from 'express';
import { created, currentUser, ok, type IdParams } from '../../common/http';
import type { CopParams } from './disbursement.schema';
import type { DisbursementService } from './disbursement.service';

export class DisbursementController {
  constructor(private readonly service: DisbursementService) {}

  view = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.view(id, currentUser(req)));
  };

  tick = (req: Request, res: Response): void => {
    const { id, itemId } = req.validated.params as CopParams;
    ok(res, this.service.tick(id, itemId, currentUser(req)));
  };

  disburse = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    created(res, this.service.disburse(id, currentUser(req)));
  };
}
