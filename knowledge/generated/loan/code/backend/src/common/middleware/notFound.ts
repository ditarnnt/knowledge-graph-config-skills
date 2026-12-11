/**
 * Implements: TC-08, LON-NF01
 * Fallback for unknown routes - responds with the standard NOT_FOUND envelope.
 */
import type { RequestHandler } from 'express';
import { AppError, HTTP_STATUS_BY_CODE } from '../errors';

export function notFound(): RequestHandler {
  return (req, _res, next) => {
    next(new AppError('NOT_FOUND', HTTP_STATUS_BY_CODE.NOT_FOUND, `Route ${req.method} ${req.path} not found`));
  };
}
