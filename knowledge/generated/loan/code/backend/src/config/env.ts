/**
 * Implements: TC-09, LON-NF04
 * Configuration loading. Configuration is read ONLY here, validated with zod, and exposed as a
 * typed, immutable `AppConfig`. Invalid configuration fails fast at startup.
 * Business parameters (session hours, upload size, target hours) are NOT environment variables;
 * they live in the `parameters` table (TSD section 5.2).
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

/** Placeholder used ONLY when NODE_ENV is development/test and no JWT_SECRET is set. */
export const DEV_PLACEHOLDER_JWT_SECRET = 'change-me-in-local-dev';

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DB_FILE: z.string().min(1).default('./data/loan.db'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters').optional(),
    UPLOAD_DIR: z.string().min(1).default('./data/uploads'),
    LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
    CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
    PUBLIC_BASE_URL: z.string().min(1).default('http://localhost:5173'),
    TZ_OFFSET_HOURS: z.coerce.number().int().min(-12).max(14).default(7),
    SCHEDULER_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && (!env.JWT_SECRET || env.JWT_SECRET === DEV_PLACEHOLDER_JWT_SECRET)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be set to a real secret when NODE_ENV=production',
      });
    }
  });

export type LogLevel = (typeof LOG_LEVELS)[number];

export interface AppConfig {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly port: number;
  readonly dbFile: string;
  readonly jwtSecret: string;
  readonly usingPlaceholderSecret: boolean;
  readonly uploadDir: string;
  readonly logLevel: LogLevel;
  readonly corsOrigin: string;
  readonly publicBaseUrl: string;
  readonly tzOffsetHours: number;
  readonly schedulerEnabled: boolean;
}

export class ConfigError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid configuration:\n  - ${issues.join('\n  - ')}`);
    this.name = 'ConfigError';
  }
}

/** Validates a raw environment map and returns the typed configuration (pure; tests pass their own values). */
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
    usingPlaceholderSecret: jwtSecret === DEV_PLACEHOLDER_JWT_SECRET,
    uploadDir: resolve(env.UPLOAD_DIR),
    logLevel: env.LOG_LEVEL,
    corsOrigin: env.CORS_ORIGIN,
    publicBaseUrl: env.PUBLIC_BASE_URL.replace(/\/+$/, ''),
    tzOffsetHours: env.TZ_OFFSET_HOURS,
    schedulerEnabled: env.SCHEDULER_ENABLED,
  });
}

/** Loads `.env` from the current working directory (if present) into process.env. */
export function loadDotEnvFile(file = '.env'): void {
  if (existsSync(file)) {
    process.loadEnvFile(file);
  }
}
