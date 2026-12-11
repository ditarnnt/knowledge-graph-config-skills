/**
 * Implements: TC-08, LON-NF06, LON-NF08
 * Structured JSON logging with pino. Log events, ids and outcomes - never passwords, tokens,
 * file contents or personal data. Sensitive keys are redacted defensively (SEC-09).
 */
import pino, { type Logger } from 'pino';
import type { LogLevel } from '../config/env';

export type { Logger };

export const REDACTED_PATHS = [
  'password',
  'passwordHash',
  'token',
  'authorization',
  'national_id',
  'nationalId',
  'mobile_phone',
  'mobilePhone',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.authorization',
  '*.national_id',
  '*.nationalId',
  '*.mobile_phone',
  '*.mobilePhone',
  'req.headers.authorization',
  'req.headers.cookie',
];

export function createLogger(level: LogLevel = 'info'): Logger {
  return pino({
    level,
    base: { service: 'loan-api' },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: { paths: REDACTED_PATHS, censor: '[REDACTED]' },
    formatters: { level: (label) => ({ level: label }) },
  });
}
