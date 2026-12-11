/**
 * Implements: TC-08, LON-F01, SEC-01
 * Bearer-token authentication. Verifies the JWT, re-reads the user (SEC-02) and sets `req.user`.
 * The verification function is injected (see AuthService.verifyToken) so this middleware stays
 * free of configuration and easy to test.
 */
import type { RequestHandler } from 'express';
import { Errors } from '../errors';
import type { AuthUser } from '../types';

export type TokenVerifier = (token: string) => AuthUser;

export function authenticate(verify: TokenVerifier): RequestHandler {
  return (req, _res, next) => {
    const header = req.get('Authorization') ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      next(Errors.unauthenticated('Missing or malformed Authorization header'));
      return;
    }
    try {
      req.user = verify(token);
      next();
    } catch {
      next(Errors.unauthenticated('Invalid or expired token'));
    }
  };
}
