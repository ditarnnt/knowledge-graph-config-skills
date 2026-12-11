/**
 * Implements: TC-17, API-37, API-38
 */
import type { Request, Response } from 'express';
import { currentUser, ok, type IdParams } from '../../common/http';
import type { LetterReviewBody } from './letters.schema';
import type { LettersService } from './letters.service';

export class LettersController {
  constructor(private readonly service: LettersService) {}

  list = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.list(id, currentUser(req)));
  };

  review = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    const body = req.validated.body as LetterReviewBody;
    ok(res, this.service.review(id, body.decision, body.remarks, currentUser(req)));
  };
}
