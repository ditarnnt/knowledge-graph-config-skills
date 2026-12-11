/**
 * Implements: TC-14, API-20, API-21, API-22, API-23, API-24, API-25
 */
import type { Request, Response } from 'express';
import { Errors } from '../../common/errors';
import { created, currentUser, ok, type IdParams } from '../../common/http';
import type { CheckParams, EddCompleteBody, HitDecisionBody, RejectBody } from './checks.schema';
import type { ChecksService } from './checks.service';

export class ChecksController {
  constructor(private readonly service: ChecksService) {}

  view = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.view(id, currentUser(req)));
  };

  retry = (req: Request, res: Response): void => {
    const { id, checkType } = req.validated.params as CheckParams;
    ok(res, this.service.retry(id, checkType, currentUser(req)));
  };

  decide = (req: Request, res: Response): void => {
    const { id, checkType } = req.validated.params as CheckParams;
    const body = req.validated.body as HitDecisionBody;
    ok(res, this.service.decideHit(id, checkType, body.decision, body.reason, currentUser(req)));
  };

  reject = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    this.service.rejectApplication(id, (req.validated.body as RejectBody).reason, currentUser(req));
    ok(res, { status: 'REJECTED' });
  };

  uploadEdd = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    if (!req.file) throw Errors.validation('A file is required', [{ field: 'file', issue: 'Required' }]);
    created(res, this.service.uploadEdd(id, req.file, currentUser(req)));
  };

  completeEdd = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.completeEdd(id, (req.validated.body as EddCompleteBody).note, currentUser(req)));
  };
}
