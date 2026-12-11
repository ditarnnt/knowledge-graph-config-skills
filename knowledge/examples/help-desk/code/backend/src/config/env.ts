/**
 * Configuration loading.
 *
 * Convention: configuration is read ONLY here, validated with zod, and exposed as a typed,
 * immutable `AppConfig` object. No other file reads `process.env` directly.
 * Invalid configuration fails fast at startup with a readable message.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { SUPPORTED_FILE_TYPES, type SupportedFileType } from '../common/fileTypes';

/** Placeholder used ONLY when NODE_ENV is development/test and no JWT_SECRET is set. */
export const DEV_PLACEHOLDER_JWT_SECRET = 'change-me-in-local-dev';

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

const csvList = (value: string): string[] =>
  value
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DB_FILE: z.string().min(1).default('./data/helpdesk.db'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters').optional(),
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^\d+[smhd]$/, 'JWT_EXPIRES_IN must look like 30m, 8h or 1d')
      .default('8h'),
    UPLOAD_DIR: z.string().min(1).default('./data/uploads'),
    MAX_UPLOAD_MB: z.coerce.number().positive().max(50).default(5),
    ALLOWED_UPLOAD_TYPES: z
      .string()
      .default('pdf,png,jpg,jpeg')
      .transform(csvList)
      .pipe(z.array(z.enum(SUPPORTED_FILE_TYPES)).min(1, 'ALLOWED_UPLOAD_TYPES must list at least one type')),
    LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
    CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (!env.JWT_SECRET || env.JWT_SECRET === DEV_PLACEHOLDER_JWT_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'JWT_SECRET must be set to a real secret when NODE_ENV=production',
        });
      }
    }
  });

export type LogLevel = (typeof LOG_LEVELS)[number];

export interface AppConfig {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly port: number;
  readonly dbFile: string;
  readonly jwtSecret: string;
  readonly jwtExpiresIn: string;
  readonly usingPlaceholderSecret: boolean;
  readonly uploadDir: string;
  readonly maxUploadBytes: number;
  readonly allowedUploadTypes: readonly SupportedFileType[];
  readonly logLevel: LogLevel;
  readonly corsOrigin: string;
}

export class ConfigError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid configuration:\n  - ${issues.join('\n  - ')}`);
    this.name = 'ConfigError';
  }
}

/**
 * Validates a raw environment map and returns the typed configuration.
 * Pure function (no global state) so tests can pass their own values.
 */
export function loadConfig(source: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new ConfigError(parsed.error.issues.map((i) => `${i.path.join('.') || 'env'}: ${i.message}`));
  }
  const env = parsed.data;
  const jwtSecret = env.JWT_SECRET ?? DEV_PLACEHOLDER_JWT_SECRET;
  const resolve = (p: string): string => (p === ':memory:' ? p : path.resolve(p));

  return Object.freeze({
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    dbFile: resolve(env.DB_FILE),
    jwtSecret,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
    usingPlaceholderSecret: jwtSecret === DEV_PLACEHOLDER_JWT_SECRET,
    uploadDir: resolve(env.UPLOAD_DIR),
    maxUploadBytes: Math.round(env.MAX_UPLOAD_MB * 1024 * 1024),
    allowedUploadTypes: Object.freeze([...new Set(env.ALLOWED_UPLOAD_TYPES)]),
    logLevel: env.LOG_LEVEL,
    corsOrigin: env.CORS_ORIGIN,
  });
}

/** Loads `.env` from the current working directory (if present) into process.env. */
export function loadDotEnvFile(file = '.env'): void {
  if (existsSync(file)) {
    process.loadEnvFile(file);
  }
}
