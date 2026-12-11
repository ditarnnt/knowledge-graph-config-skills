/**
 * Central error handler - the ONLY place that writes error responses.
 *
 *   { "error": { "code", "message", "details"? }, "requestId" }
 *
 * Known errors (AppError, ZodError, body-parser errors) map to their code; anything else is
 * logged with its stack and returned as INTERNAL_ERROR without internal details.
 */
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError, Errors, isAppError } from '../errors';
import type { Logger } from '../logger';
import { zodIssuesToDetails } from './validate';

interface BodyParserError extends Error {
  type?: string;
  status?: number;
}

function toAppError(err: unknown): AppError | undefined {
  if (isAppError(err)) return err;
  if (err instanceof ZodError) return Errors.validation('Request validation failed', zodIssuesToDetails(err));
  const bp = err as BodyParserError;
  if (bp?.type === 'entity.parse.failed') return Errors.validation('Malformed JSON request body');
  if (bp?.type === 'entity.too.large') return Errors.validation('Request body is too large');
  return undefined;
}

export function errorHandler(fallbackLogger: Logger): ErrorRequestHandler {
  // Express recognises error handlers by their 4-argument signature.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  return (err, req, res, _next) => {
    const log = req.log ?? fallbackLogger;
    const known = toAppError(err);
    const appError = known ?? Errors.internal();

    if (!known) {
      log.error({ err }, 'unhandled error');
    } else if (appError.httpStatus >= 500) {
      log.error({ code: appError.code, err }, appError.message);
    }

    if (res.headersSent) return;
    res.status(appError.httpStatus).json({
      error: {
        code: appError.code,
        message: appError.message,
        ...(appError.details && appError.details.length > 0 ? { details: appError.details } : {}),
      },
      requestId: req.requestId,
    });
  };
}
