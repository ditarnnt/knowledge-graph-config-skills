/**
 * Implements: TC-18, API-39, API-40
 */
import type { Request, Response } from 'express';
import { ok } from '../../common/http';
import type { AnswerBody, TokenParams } from './offers.schema';
import type { OffersService } from './offers.service';

export class OffersController {
  constructor(private readonly service: OffersService) {}

  summary = (req: Request, res: Response): void => {
    const { token } = req.validated.params as TokenParams;
    ok(res, this.service.summary(token));
  };

  answer = (req: Request, res: Response): void => {
    const { token } = req.validated.params as TokenParams;
    const body = req.validated.body as AnswerBody;
    ok(res, this.service.answer(token, body.answer, body.reason));
  };
}
