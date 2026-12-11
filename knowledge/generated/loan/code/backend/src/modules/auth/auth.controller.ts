/**
 * Implements: TC-10, API-02, API-03
 */
import type { Request, Response } from 'express';
import { currentUser, ok } from '../../common/http';
import type { LoginBody } from './auth.schema';
import type { AuthService } from './auth.service';

export class AuthController {
  constructor(private readonly service: AuthService) {}

  login = (req: Request, res: Response): void => {
    ok(res, this.service.login(req.validated.body as LoginBody));
  };

  me = (req: Request, res: Response): void => {
    ok(res, this.service.me(currentUser(req)));
  };
}
