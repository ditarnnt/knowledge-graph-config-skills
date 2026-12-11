import { describe, expect, it } from 'vitest';
import { AppError, ErrorCodes, Errors, HTTP_STATUS_BY_CODE } from '../../src/common/errors';

describe('common/errors', () => {
  it('[UT-HD-026] maps every error code to its documented HTTP status', () => {
    expect(HTTP_STATUS_BY_CODE).toEqual({
      VALIDATION_ERROR: 400,
      UNAUTHENTICATED: 401,
      FORBIDDEN: 403,
      NOT_FOUND: 404,
      CONFLICT: 409,
      INVALID_STATE_TRANSITION: 409,
      FILE_TOO_LARGE: 413,
      UNSUPPORTED_FILE_TYPE: 415,
      INTERNAL_ERROR: 500,
    });
    expect(Object.keys(ErrorCodes).sort()).toEqual(Object.keys(HTTP_STATUS_BY_CODE).sort());
  });

  it('[UT-HD-027] factory helpers build AppErrors with matching code, status, message and details', () => {
    const err = Errors.validation('Request validation failed', [{ field: 'title', issue: 'Required' }]);
    expect(err).toBeInstanceOf(AppError);
    expect(err).toMatchObject({ code: 'VALIDATION_ERROR', httpStatus: 400, details: [{ field: 'title', issue: 'Required' }] });
    expect(Errors.notFound('Ticket', 9)).toMatchObject({ code: 'NOT_FOUND', httpStatus: 404, message: 'Ticket 9 not found' });
    expect(Errors.invalidTransition('x')).toMatchObject({ code: 'INVALID_STATE_TRANSITION', httpStatus: 409 });
    expect(Errors.fileTooLarge(5 * 1024 * 1024)).toMatchObject({ code: 'FILE_TOO_LARGE', httpStatus: 413 });
    expect(Errors.unsupportedFileType(['pdf'])).toMatchObject({ code: 'UNSUPPORTED_FILE_TYPE', httpStatus: 415 });
  });
});
