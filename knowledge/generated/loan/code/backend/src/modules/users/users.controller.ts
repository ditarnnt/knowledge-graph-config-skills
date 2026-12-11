/**
 * Implements: TC-10, API-04, API-05
 */
import type { Request, Response } from 'express';
import { currentUser, ok, okPage, type IdParams } from '../../common/http';
import type { ListUsersQuery, UpdateUserBody } from './users.schema';
import type { UsersService } from './users.service';

export class UsersController {
  constructor(private readonly service: UsersService) {}

  list = (req: Request, res: Response): void => {
    okPage(res, this.service.list(req.validated.query as ListUsersQuery, currentUser(req)));
  };

  update = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.update(id, req.validated.body as UpdateUserBody, currentUser(req)));
  };
}
