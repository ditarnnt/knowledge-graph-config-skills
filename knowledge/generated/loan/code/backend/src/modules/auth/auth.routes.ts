/**
 * Implements: TC-10, API-02, API-03
 */
import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http';
import { validate } from '../../common/middleware/validate';
import type { AuthController } from './auth.controller';
import { loginBody } from './auth.schema';

/** Mounted at /api/v1/auth */
export function createAuthRouter(controller: AuthController, authenticate: RequestHandler): Router {
  const router = Router();
  router.post('/login', validate({ body: loginBody }), asyncHandler(controller.login));
  router.get('/me', authenticate, asyncHandler(controller.me));
  return router;
}
