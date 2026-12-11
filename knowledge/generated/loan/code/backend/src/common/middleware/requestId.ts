/**
 * Implements: TC-08, LON-NF03
 * Correlation id: accept a well-formed incoming `X-Request-Id`, otherwise generate a UUID.
 * The id is echoed in the response header, attached to every log line and to error envelopes.
 */
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { Logger } from '../logger';

export const REQUEST_ID_HEADER = 'X-Request-Id';
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

export function requestId(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const incoming = req.get(REQUEST_ID_HEADER);
    const id = incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
    req.requestId = id;
    req.log = logger.child({ requestId: id });
    req.validated = {};
    res.setHeader(REQUEST_ID_HEADER, id);
    next();
  };
}
