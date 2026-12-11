/**
 * Structured JSON logging with pino.
 *
 * Rules:
 *  - Log events, ids and outcomes - never passwords, tokens, file contents or personal data
 *    (names, e-mail addresses, free-text descriptions).
 *  - Always log through `req.log` inside a request so the `requestId` is attached.
 *  - Sensitive keys are redacted defensively even if someone logs them by mistake.
 */
import pino, { type Logger } from 'pino';
import type { LogLevel } from '../config/env';

export type { Logger };

export const REDACTED_PATHS = [
  'password',
  'passwordHash',
  'token',
  'authorization',
  'email',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.authorization',
  '*.email',
  'req.headers.authorization',
  'req.headers.cookie',
];

export function createLogger(level: LogLevel = 'info'): Logger {
  return pino({
    level,
    base: { service: 'helpdesk-api' },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: { paths: REDACTED_PATHS, censor: '[REDACTED]' },
    formatters: {
      level: (label) => ({ level: label }),
    },
  });
}
