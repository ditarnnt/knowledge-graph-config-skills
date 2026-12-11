/**
 * Implements: TC-08, LON-F01, SEC-02, BRL-03
 * Coarse-grained, route-level authorization: `requireRole('CREDIT_ANALYST')`.
 * Ownership and segregation-of-duties checks live in the service layer (SEC-03, SEC-04).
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
