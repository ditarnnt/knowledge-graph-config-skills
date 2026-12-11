/**
 * Implements: TC-22, API-51, API-52
 */
import type { Request, Response } from 'express';
import { currentUser, ok } from '../../common/http';
import type { UpdateParameterBody } from './parameters.schema';
import type { ParametersService } from './parameters.service';

export class ParametersController {
  constructor(private readonly service: ParametersService) {}

  list = (_req: Request, res: Response): void => {
    ok(res, this.service.list());
  };

  update = (req: Request, res: Response): void => {
    const { key } = req.params as { key: string };
    ok(res, this.service.update(key, (req.validated.body as UpdateParameterBody).value, currentUser(req)));
  };
}
