/**
 * Implements: TC-08, LON-NF03, LON-NF08
 * Access log: one structured line per request, written when the response finishes.
 * Logs method, route path (without query string), status, duration and user id - never bodies.
 */
import type { RequestHandler } from 'express';

export function requestLogger(): RequestHandler {
  return (req, res, next) => {
    const startedAt = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      const entry = {
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status: res.statusCode,
        durationMs: Math.round(durationMs * 10) / 10,
        userId: req.user?.id,
      };
      if (res.statusCode >= 500) req.log.error(entry, 'request failed');
      else if (res.statusCode >= 400) req.log.warn(entry, 'request rejected');
      else req.log.info(entry, 'request completed');
    });
    next();
  };
}
