import type { Request, Response } from 'express';
import { created, currentUser, noContent, ok, type IdParams } from '../../common/http';
import type { CreateCategoryBody, ListCategoriesQuery, UpdateCategoryBody } from './categories.schema';
import type { CategoriesService } from './categories.service';

export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const { includeInactive } = req.validated.query as ListCategoriesQuery;
    ok(res, await this.service.list(includeInactive, currentUser(req)));
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validated.params as IdParams;
    ok(res, await this.service.getById(id));
  };

  create = async (req: Request, res: Response): Promise<void> => {
    created(res, await this.service.create(req.validated.body as CreateCategoryBody, currentUser(req)));
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validated.params as IdParams;
    ok(res, await this.service.update(id, req.validated.body as UpdateCategoryBody, currentUser(req)));
  };

  delete = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validated.params as IdParams;
    await this.service.delete(id, currentUser(req));
    noContent(res);
  };
}
