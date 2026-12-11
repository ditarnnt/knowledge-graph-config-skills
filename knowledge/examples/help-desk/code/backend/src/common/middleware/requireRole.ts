/**
 * Coarse-grained, route-level authorization: `requireRole('SUPERVISOR', 'ADMIN')`.
 * Fine-grained ownership checks ("is this MY ticket?") belong in the service layer.
 */
import type { RequestHandler } from 'express';
import { Errors } from '../errors';
import type { Role } from '../types';

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(Errors.unauthenticated());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(Errors.forbidden(`This action requires one of the roles: ${roles.join(', ')}`));
      return;
    }
    next();
  };
}
