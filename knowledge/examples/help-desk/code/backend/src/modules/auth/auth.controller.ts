import type { Request, Response } from 'express';
import { currentUser, ok } from '../../common/http';
import type { LoginBody } from './auth.schema';
import type { AuthService } from './auth.service';

export class AuthController {
  constructor(private readonly service: AuthService) {}

  login = async (req: Request, res: Response): Promise<void> => {
    ok(res, await this.service.login(req.validated.body as LoginBody));
  };

  me = async (req: Request, res: Response): Promise<void> => {
    ok(res, await this.service.me(currentUser(req)));
  };
}
