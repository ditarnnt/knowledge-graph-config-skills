/**
 * HTTP adapter for tickets: reads validated input, calls the service, writes the envelope.
 * No SQL and no business rules here.
 */
import type { Request, Response } from 'express';
import { created, currentUser, ok, okPage, type IdParams } from '../../common/http';
import type { AssignBody, CreateTicketBody, ExportTicketsQuery, ListTicketsQuery, TransitionBody } from './tickets.schema';
import type { TicketsService } from './tickets.service';

export class TicketsController {
  constructor(private readonly service: TicketsService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    okPage(res, await this.service.list(req.validated.query as ListTicketsQuery, currentUser(req)));
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validated.params as IdParams;
    ok(res, await this.service.getById(id, currentUser(req)));
  };

  create = async (req: Request, res: Response): Promise<void> => {
    created(res, await this.service.create(req.validated.body as CreateTicketBody, currentUser(req)));
  };

  transition = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validated.params as IdParams;
    ok(res, await this.service.transition(id, req.validated.body as TransitionBody, currentUser(req)));
  };

  assign = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validated.params as IdParams;
    ok(res, await this.service.assign(id, req.validated.body as AssignBody, currentUser(req)));
  };

  pullNext = async (req: Request, res: Response): Promise<void> => {
    ok(res, await this.service.pullNext(currentUser(req)));
  };

  history = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validated.params as IdParams;
    ok(res, await this.service.history(id, currentUser(req)));
  };

  /** File download - the only ticket endpoint that does not use the JSON envelope. */
  exportCsv = async (req: Request, res: Response): Promise<void> => {
    const csv = await this.service.exportCsv(req.validated.query as ExportTicketsQuery, currentUser(req));
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="tickets-${stamp}.csv"`);
    res.status(200).send(csv);
  };
}
