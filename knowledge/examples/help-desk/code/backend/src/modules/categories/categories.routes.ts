import { Router, type RequestHandler } from 'express';
import { asyncHandler, idParams } from '../../common/http';
import { requireRole } from '../../common/middleware/requireRole';
import { validate } from '../../common/middleware/validate';
import type { CategoriesController } from './categories.controller';
import { createCategoryBody, listCategoriesQuery, updateCategoryBody } from './categories.schema';

/** Mounted at /api/v1/categories */
export function createCategoriesRouter(controller: CategoriesController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.get('/', validate({ query: listCategoriesQuery }), asyncHandler(controller.list));
  router.get('/:id', validate({ params: idParams }), asyncHandler(controller.getById));
  router.post('/', requireRole('ADMIN'), validate({ body: createCategoryBody }), asyncHandler(controller.create));
  router.patch('/:id', requireRole('ADMIN'), validate({ params: idParams, body: updateCategoryBody }), asyncHandler(controller.update));
  router.delete('/:id', requireRole('ADMIN'), validate({ params: idParams }), asyncHandler(controller.delete));
  return router;
}
