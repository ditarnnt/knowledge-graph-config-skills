import type { Request, Response } from 'express';
import { currentUser, ok } from '../../common/http';
import type { ParameterKeyParams, UpdateParameterBody } from './parameters.schema';
import type { ParametersService } from './parameters.service';

export class ParametersController {
  constructor(private readonly service: ParametersService) {}

  list = async (_req: Request, res: Response): Promise<void> => {
    ok(res, await this.service.list());
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { key } = req.validated.params as ParameterKeyParams;
    const { value } = req.validated.body as UpdateParameterBody;
    ok(res, await this.service.update(key, value, currentUser(req)));
  };
}
