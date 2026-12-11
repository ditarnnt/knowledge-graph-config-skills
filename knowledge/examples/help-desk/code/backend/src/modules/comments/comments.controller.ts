import type { Request, Response } from 'express';
import { created, currentUser, ok } from '../../common/http';
import type { CreateCommentBody, TicketIdParams } from './comments.schema';
import type { CommentsService } from './comments.service';

export class CommentsController {
  constructor(private readonly service: CommentsService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const { ticketId } = req.validated.params as TicketIdParams;
    ok(res, await this.service.list(ticketId, currentUser(req)));
  };

  add = async (req: Request, res: Response): Promise<void> => {
    const { ticketId } = req.validated.params as TicketIdParams;
    const { body } = req.validated.body as CreateCommentBody;
    created(res, await this.service.add(ticketId, body, currentUser(req)));
  };
}
