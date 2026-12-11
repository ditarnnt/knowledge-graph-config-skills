/**
 * Implements: TC-08, LON-NF01
 * Express Request augmentation used across the API.
 */
import type { Logger } from 'pino';
import type { AuthUser } from '../common/types';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Correlation id (incoming X-Request-Id or generated UUID). */
      requestId: string;
      /** Request-scoped child logger that always carries `requestId`. */
      log: Logger;
      /** Set by the `authenticate` middleware. */
      user?: AuthUser;
      /** Parsed + validated input set by the `validate` middleware. */
      validated: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };
    }
  }
}

export {};
