/**
 * HTTP helpers shared by all controllers.
 *
 * Convention: controllers ALWAYS respond through `ok` / `created` / `noContent` so every
 * success response uses the same envelope:
 *
 *   { "data": <payload>, "meta": { "page": 1, "pageSize": 20, "total": 57 } }   // meta only for lists
 */
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { z } from 'zod';
import { Errors } from './errors';
import type { AuthUser, PageRequest, PageResult, SortSpec } from './types';

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
}

export function ok<T>(res: Response, data: T, meta?: PageMeta): void {
  res.status(200).json(meta ? { data, meta } : { data });
}

export function created<T>(res: Response, data: T): void {
  res.status(201).json({ data });
}

export function noContent(res: Response): void {
  res.status(204).end();
}

/** Sends a PageResult as `data` + `meta`. */
export function okPage<T>(res: Response, result: PageResult<T>): void {
  ok(res, result.items, { page: result.page, pageSize: result.pageSize, total: result.total });
}

/** Express 4 does not forward rejected promises - wrap every async handler with this. */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown> | unknown,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve()
      .then(() => handler(req, res, next))
      .catch(next);
  };
}

/** Returns the authenticated user or throws UNAUTHENTICATED (route forgot `authenticate`). */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw Errors.unauthenticated();
  return req.user;
}

// ---------------------------------------------------------------------------
// Pagination, sorting and free-text query parameters
// ---------------------------------------------------------------------------

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** zod shape for `page` and `pageSize` (defaults 1 / 20, max pageSize 100). */
export const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
};

/** zod shape for the free-text search parameter `q`. */
export const searchQuery = {
  q: z.string().trim().max(100).optional(),
};

/**
 * zod schema for a `sort` parameter such as `-createdAt` (desc) or `priority` (asc).
 * Only fields in the allow-list are accepted, which also prevents SQL injection via ORDER BY.
 */
export function sortQuery<F extends string>(allowed: readonly [F, ...F[]], defaultSort: `${'-' | ''}${NoInfer<F>}`) {
  return z
    .string()
    .trim()
    .default(defaultSort)
    .transform((raw, ctx): SortSpec<F> => {
      const direction = raw.startsWith('-') ? 'desc' : 'asc';
      const field = raw.replace(/^[-+]/, '') as F;
      if (!allowed.includes(field)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Must be one of: ${allowed.join(', ')} (prefix - for descending)` });
        return z.NEVER;
      }
      return { field, direction };
    });
}

/** Comma separated enum list, e.g. `status=NEW,ASSIGNED`. */
export function csvEnumQuery<T extends string>(values: readonly [T, ...T[]]) {
  return z
    .string()
    .transform((raw) => raw.split(',').map((v) => v.trim()).filter(Boolean))
    .pipe(z.array(z.enum(values)).min(1));
}

/** Plain pagination parser for callers that do not use a zod schema. */
export function parsePagination(query: Record<string, unknown>): PageRequest {
  return z.object(paginationQuery).parse(query);
}

export function offsetOf(page: PageRequest): number {
  return (page.page - 1) * page.pageSize;
}

export function toPageResult<T>(items: T[], total: number, page: PageRequest): PageResult<T> {
  return { items, total, page: page.page, pageSize: page.pageSize };
}

/** Standard `:id` route parameter. */
export const idParams = z.object({ id: z.coerce.number().int().positive() });
export type IdParams = z.infer<typeof idParams>;
