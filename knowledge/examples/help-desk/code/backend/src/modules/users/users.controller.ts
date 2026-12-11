import type { Request, Response } from 'express';
import { okPage } from '../../common/http';
import type { ListUsersQuery } from './users.schema';
import type { UsersService } from './users.service';

export class UsersController {
  constructor(private readonly service: UsersService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    okPage(res, await this.service.list(req.validated.query as ListUsersQuery));
  };
}
