/**
 * Implements: TC-21, API-48, API-49, API-50
 */
import type { Request, Response } from 'express';
import { currentUser, ok, okPage, type IdParams } from '../../common/http';
import type { ListTasksQuery, ReassignBody } from './tasks.schema';
import type { TasksService } from './tasks.service';

export class TasksController {
  constructor(private readonly service: TasksService) {}

  list = (req: Request, res: Response): void => {
    const q = req.validated.query as ListTasksQuery;
    okPage(res, this.service.list(q, q, currentUser(req)));
  };

  next = (req: Request, res: Response): void => {
    const task = this.service.next(currentUser(req));
    ok(res, task ?? { message: 'No work available' });
  };

  reassign = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    const body = req.validated.body as ReassignBody;
    ok(res, this.service.reassign(id, body.assigneeId, body.reason, currentUser(req)));
  };
}
