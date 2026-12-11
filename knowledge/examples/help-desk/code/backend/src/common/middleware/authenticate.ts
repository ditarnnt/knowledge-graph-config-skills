/**
 * Bearer-token authentication. Verifies the JWT and sets `req.user = { id, role, name }`.
 * The verification function is injected (see AuthService.verifyToken) to keep this
 * middleware free of configuration and easy to test.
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
