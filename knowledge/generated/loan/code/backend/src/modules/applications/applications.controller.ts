/**
 * Implements: TC-12, API-10, API-11, API-12, API-13, API-14, API-15, API-16
 */
import type { Request, Response } from 'express';
import { created, currentUser, ok, okPage, type IdParams } from '../../common/http';
import type { AuditService } from '../audit/audit.service';
import type { ApplicantBody, ReviewBody } from './applications.schema';
import type { ApplicationsService } from './applications.service';

export class ApplicationsController {
  constructor(
    private readonly service: ApplicationsService,
    private readonly audit: AuditService,
  ) {}

  create = (req: Request, res: Response): void => {
    const user = currentUser(req);
    const app = this.service.create(user);
    created(res, this.service.getDetail(app.id, user));
  };

  getById = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.getDetail(id, currentUser(req)));
  };

  update = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.update(id, req.validated.body as ApplicantBody, currentUser(req)));
  };

  submit = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.submit(id, currentUser(req)));
  };

  review = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.review(id, req.validated.body as ReviewBody, currentUser(req)));
  };

  history = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.history(id, currentUser(req)));
  };

  auditTab = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    const q = req.validated.query as { page: number; pageSize: number };
    this.service.getVisible(id, currentUser(req));
    okPage(res, this.audit.list({ applicationId: id }, q));
  };
}
