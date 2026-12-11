/**
 * Implements: TC-08, LON-NF02
 * Request validation with zod. Parsed (typed, defaulted, coerced) values are stored on
 * `req.validated.{body,query,params}`; controllers read ONLY from there.
 * Any failure becomes VALIDATION_ERROR with one `details` entry per invalid field.
 */
import type { RequestHandler } from 'express';
import type { ZodError, ZodTypeAny } from 'zod';
import { Errors, type ErrorDetail } from '../errors';

export interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export function zodIssuesToDetails(error: ZodError, prefix?: string): ErrorDetail[] {
  return error.issues.map((issue) => {
    const path = issue.path.join('.');
    const field = [prefix, path].filter(Boolean).join('.') || prefix || 'request';
    return { field, issue: issue.message };
  });
}

export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    const details: ErrorDetail[] = [];
    const parts = ['params', 'query', 'body'] as const;
    for (const part of parts) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        req.validated[part] = result.data;
      } else {
        // Body fields are reported by their own name ("title"); query/params get a prefix-free name too.
        details.push(...zodIssuesToDetails(result.error));
      }
    }
    if (details.length > 0) {
      next(Errors.validation('Request validation failed', details));
      return;
    }
    next();
  };
}
