/**
 * Implements: TC-15, API-26, API-27, API-28, API-29
 */
import type { Request, Response } from 'express';
import { currentUser, ok, type IdParams } from '../../common/http';
import type { FinaliseBody, RecordBody, VerificationParams } from './verification.schema';
import type { VerificationService } from './verification.service';

export class VerificationController {
  constructor(private readonly service: VerificationService) {}

  view = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.view(id, currentUser(req)));
  };

  record = (req: Request, res: Response): void => {
    const { id, type } = req.validated.params as VerificationParams;
    const body = req.validated.body as RecordBody;
    ok(res, this.service.record(id, type, body.result, body.note, currentUser(req)));
  };

  addOptional = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.addOptional(id, (req.validated.body as { type: string }).type, currentUser(req)));
  };

  finalise = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    const body = req.validated.body as FinaliseBody;
    ok(res, this.service.finalise(id, body.result, body.reason, currentUser(req)));
  };
}
