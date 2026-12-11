/**
 * Implements: TC-08, LON-NF03, LON-NF06
 * Error model. Business and validation failures are thrown as `AppError` from any layer
 * (usually the service). The central `errorHandler` renders them as the standard envelope:
 *   { "error": { "code", "message", "details": [{ "field", "issue" }] }, "requestId" }
 */

export const ErrorCodes = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  INVALID_STATE_TRANSITION: 'INVALID_STATE_TRANSITION',
  BUSINESS_RULE_VIOLATION: 'BUSINESS_RULE_VIOLATION',
  LINK_INVALID: 'LINK_INVALID',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  UNSUPPORTED_FILE_TYPE: 'UNSUPPORTED_FILE_TYPE',
  ADAPTER_ERROR: 'ADAPTER_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

/** Single source of truth for code -> HTTP status mapping (TSD section 5.2, error codes). */
export const HTTP_STATUS_BY_CODE: Readonly<Record<ErrorCode, number>> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INVALID_STATE_TRANSITION: 409,
  BUSINESS_RULE_VIOLATION: 422,
  LINK_INVALID: 410,
  FILE_TOO_LARGE: 413,
  UNSUPPORTED_FILE_TYPE: 415,
  ADAPTER_ERROR: 502,
  INTERNAL_ERROR: 500,
};

export interface ErrorDetail {
  field: string;
  issue: string;
}

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly httpStatus: number,
    message: string,
    public readonly details?: ErrorDetail[],
  ) {
    super(message);
    this.name = 'AppError';
  }
}

const make = (code: ErrorCode, message: string, details?: ErrorDetail[]): AppError =>
  new AppError(code, HTTP_STATUS_BY_CODE[code], message, details);

/** Factory helpers - prefer these over `new AppError(...)`. Messages are safe to show to an end user. */
export const Errors = {
  validation: (message: string, details?: ErrorDetail[]) => make('VALIDATION_ERROR', message, details),
  unauthenticated: (message = 'Authentication is required') => make('UNAUTHENTICATED', message),
  forbidden: (message = 'You are not allowed to perform this action') => make('FORBIDDEN', message),
  notFound: (entity: string, id?: string | number) =>
    make('NOT_FOUND', id === undefined ? `${entity} not found` : `${entity} ${id} not found`),
  conflict: (message: string, details?: ErrorDetail[]) => make('CONFLICT', message, details),
  invalidTransition: (message: string, details?: ErrorDetail[]) => make('INVALID_STATE_TRANSITION', message, details),
  businessRule: (message: string, details?: ErrorDetail[]) => make('BUSINESS_RULE_VIOLATION', message, details),
  linkInvalid: () => make('LINK_INVALID', 'This link is no longer valid'),
  fileTooLarge: (maxBytes: number) =>
    make('FILE_TOO_LARGE', `File exceeds the maximum size of ${Math.round((maxBytes / 1024 / 1024) * 10) / 10} MB`),
  unsupportedFileType: (allowed: readonly string[]) =>
    make('UNSUPPORTED_FILE_TYPE', `Unsupported file type. Allowed types: ${allowed.join(', ')}`),
  adapter: (system: string, message: string) =>
    make('ADAPTER_ERROR', message, [{ field: system, issue: 'Error' }]),
  internal: (message = 'An unexpected error occurred') => make('INTERNAL_ERROR', message),
};

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}
