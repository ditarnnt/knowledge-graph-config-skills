/**
 * Implements: TC-07, LON-F01, SEC-01
 * Single HTTP client for the UI (the only place that calls `fetch`).
 *  - prefixes /api/v1 and attaches the Bearer token
 *  - unwraps the success envelope `{ data, meta }`
 *  - turns the error envelope `{ error: { code, message, details }, requestId }` into a typed `ApiError`
 *  - notifies the auth layer on 401 so the session can be cleared
 */
import type { ErrorDetail, PageMeta } from './types';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details: ErrorDetail[] = [],
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Field -> message map, used to show server-side validation next to form inputs. */
  fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.details.map((d) => [d.field, d.issue]));
  }
}

export type QueryValue = string | number | boolean | undefined | null;
export type Query = Record<string, QueryValue>;

export interface ApiResult<T> {
  data: T;
  meta?: PageMeta;
}

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return `${API_BASE_URL}${path}${qs ? `?${qs}` : ''}`;
}

async function toApiError(res: Response): Promise<ApiError> {
  const requestId = res.headers.get('X-Request-Id') ?? undefined;
  try {
    const body = (await res.json()) as { error?: { code: string; message: string; details?: ErrorDetail[] }; requestId?: string };
    if (body?.error) {
      return new ApiError(res.status, body.error.code, body.error.message, body.error.details ?? [], body.requestId ?? requestId);
    }
  } catch {
    // non-JSON error body (proxy error, server down...)
  }
  return new ApiError(res.status, res.status >= 500 ? 'INTERNAL_ERROR' : 'UNKNOWN_ERROR', `Request failed (${res.status})`, [], requestId);
}

async function send(method: string, path: string, options: { query?: Query; body?: unknown } = {}): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body; // browser sets the multipart boundary
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, options.query), { method, headers, body });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Is the API running?');
  }
  if (!res.ok) {
    const error = await toApiError(res);
    if (res.status === 401 && authToken && unauthorizedHandler) unauthorizedHandler();
    throw error;
  }
  return res;
}

async function json<T>(method: string, path: string, options: { query?: Query; body?: unknown } = {}): Promise<ApiResult<T>> {
  const res = await send(method, path, options);
  if (res.status === 204) return { data: undefined as T };
  return (await res.json()) as ApiResult<T>;
}

function fileNameFrom(res: Response, fallback: string): string {
  const header = res.headers.get('Content-Disposition') ?? '';
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header);
  return match ? decodeURIComponent(match[1]) : fallback;
}

export const api = {
  get: <T>(path: string, query?: Query) => json<T>('GET', path, { query }),
  post: <T>(path: string, body?: unknown) => json<T>('POST', path, { body }),
  put: <T>(path: string, body?: unknown) => json<T>('PUT', path, { body }),
  patch: <T>(path: string, body?: unknown) => json<T>('PATCH', path, { body }),
  /** Multipart upload: one file plus optional text fields (for example docType). */
  upload: <T>(path: string, file: File, fields: Record<string, string> = {}, field = 'file') => {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    form.append(field, file);
    return json<T>('POST', path, { body: form });
  },
  /** Binary download (CSV export, documents) - returns the blob and the server-provided file name. */
  download: async (path: string, query?: Query, fallbackName = 'download') => {
    const res = await send('GET', path, { query });
    return { blob: await res.blob(), fileName: fileNameFrom(res, fallbackName) };
  },
};

/** Triggers a browser "save file" for a blob. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
