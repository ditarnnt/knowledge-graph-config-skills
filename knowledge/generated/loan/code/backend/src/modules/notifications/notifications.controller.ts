/**
 * Implements: TC-19, API-44
 */
import type { Request, Response } from 'express';
import { currentUser, ok, type IdParams } from '../../common/http';
import type { NotificationsService } from './notifications.service';

export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  list = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.list(id, currentUser(req)));
  };
}
