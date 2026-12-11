import { Writable } from 'node:stream';
import pino from 'pino';
import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createLogger, REDACTED_PATHS } from '../../src/common/logger';
import { escapeCsvCell, toCsv } from '../../src/common/csv';
import { AppError, Errors, HTTP_STATUS_BY_CODE, isAppError } from '../../src/common/errors';
import { extensionOf, isAllowedDeclaredType, matchesSignature } from '../../src/common/fileTypes';
import { sha256Hex } from '../../src/common/ids';
import { maskTail } from '../../src/common/mask';
import { sortQuery } from '../../src/common/http';
import { authenticate } from '../../src/common/middleware/authenticate';
import { errorHandler } from '../../src/common/middleware/errorHandler';
import { requireRole } from '../../src/common/middleware/requireRole';
import { validate } from '../../src/common/middleware/validate';
import { ConfigError, DEV_PLACEHOLDER_JWT_SECRET, loadConfig } from '../../src/config/env';
import { z } from 'zod';

function run(mw: (req: Request, res: Response, next: (e?: unknown) => void) => void, req: Partial<Request>): unknown {
  let received: unknown = 'not called';
  mw(req as Request, {} as Response, (e) => { received = e; });
  return received;
}

describe('common/errors - error catalogue (LON-NF01)', () => {
  it('UT-LON-057 maps every error code to the documented HTTP status (LON-NF01)', () => {
    expect(HTTP_STATUS_BY_CODE).toMatchObject({
      VALIDATION_ERROR: 400, UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404, CONFLICT: 409,
      INVALID_STATE_TRANSITION: 409, BUSINESS_RULE_VIOLATION: 422, LINK_INVALID: 410, FILE_TOO_LARGE: 413,
      UNSUPPORTED_FILE_TYPE: 415, ADAPTER_ERROR: 502, INTERNAL_ERROR: 500,
    });
  });

  it('UT-LON-058 factory helpers build AppError instances with message and details (LON-NF01)', () => {
    const e = Errors.validation('Bad', [{ field: 'x', issue: 'y' }]);
    expect(isAppError(e)).toBe(true);
    expect(e).toBeInstanceOf(AppError);
    expect(e.httpStatus).toBe(400);
    expect(e.details).toEqual([{ field: 'x', issue: 'y' }]);
    expect(Errors.notFound('Application', 5).message).toBe('Application 5 not found');
    expect(Errors.notFound('Application').message).toBe('Application not found');
    expect(Errors.linkInvalid().message).toBe('This link is no longer valid');
    expect(Errors.fileTooLarge(5 * 1024 * 1024).message).toContain('5 MB');
    expect(Errors.adapter('CEMTEX', 'down').details).toEqual([{ field: 'CEMTEX', issue: 'Error' }]);
    expect(isAppError(new Error('plain'))).toBe(false);
  });

  it('UT-LON-059 the error handler returns the envelope with code, message, details and request id and never a stack (LON-NF01, LON-NF03)', () => {
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    const handler = errorHandler(createLogger('silent'));
    handler(Errors.conflict('Already done'), { requestId: 'req-12345678' } as Request, { status, json, headersSent: false } as unknown as Response, () => undefined);
    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({ error: { code: 'CONFLICT', message: 'Already done', details: [] }, requestId: 'req-12345678' });
  });

  it('UT-LON-060 an unexpected error becomes INTERNAL_ERROR 500 without leaking its message (LON-NF01)', () => {
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    errorHandler(createLogger('silent'))(new Error('secret SQL text'), { requestId: 'r' } as Request, { status, json, headersSent: false } as unknown as Response, () => undefined);
    expect(status).toHaveBeenCalledWith(500);
    const body = json.mock.calls[0][0];
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toContain('secret SQL text');
  });

  it('UT-LON-061 malformed JSON and zod errors become 400 VALIDATION_ERROR (LON-NF01, LON-NF02)', () => {
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    const res = { status, json, headersSent: false } as unknown as Response;
    const handler = errorHandler(createLogger('silent'));
    handler(Object.assign(new Error('bad'), { type: 'entity.parse.failed' }), {} as Request, res, () => undefined);
    expect(status).toHaveBeenLastCalledWith(400);
    expect(json.mock.calls[0][0].error.message).toBe('Malformed JSON request body');
    const parsed = z.object({ n: z.number() }).safeParse({ n: 'x' });
    if (parsed.success) throw new Error('expected failure');
    handler(parsed.error, {} as Request, res, () => undefined);
    expect(json.mock.calls[1][0].error.details[0].field).toBe('n');
  });
});

describe('middleware (LON-F01, LON-NF02)', () => {
  it('UT-LON-062 authenticate rejects a missing or non-Bearer header with 401 (LON-F01)', () => {
    const verify = vi.fn();
    const mw = authenticate(verify);
    const none = run(mw, { get: () => undefined } as never) as AppError;
    expect(none.code).toBe('UNAUTHENTICATED');
    const basic = run(mw, { get: () => 'Basic abc' } as never) as AppError;
    expect(basic.code).toBe('UNAUTHENTICATED');
    expect(verify).not.toHaveBeenCalled();
  });

  it('UT-LON-063 authenticate sets req.user for a valid token and returns 401 when verification throws (LON-F01)', () => {
    const user = { id: 1, userId: 'sales.01', role: 'SALES_OFFICER', name: 'S', tier: null };
    const req = { get: () => 'Bearer abc' } as unknown as Request;
    expect(run(authenticate(() => user as never), req)).toBeUndefined();
    expect(req.user).toEqual(user);
    const bad = run(authenticate(() => { throw new Error('expired'); }), { get: () => 'Bearer abc' } as never) as AppError;
    expect(bad.code).toBe('UNAUTHENTICATED');
    expect(bad.message).toBe('Invalid or expired token');
  });

  it('UT-LON-064 requireRole lets listed roles pass and returns 403 for others and 401 without a user (LON-F01)', () => {
    const mw = requireRole('CREDIT_ANALYST', 'APPROVER');
    expect(run(mw, { user: { role: 'APPROVER' } } as never)).toBeUndefined();
    const denied = run(mw, { user: { role: 'SALES_OFFICER' } } as never) as AppError;
    expect(denied.code).toBe('FORBIDDEN');
    expect(denied.message).toContain('CREDIT_ANALYST, APPROVER');
    expect((run(mw, {} as never) as AppError).code).toBe('UNAUTHENTICATED');
  });

  it('UT-LON-065 validate stores parsed values and reports all invalid parts together (LON-NF02)', () => {
    const mw = validate({ params: z.object({ id: z.coerce.number().int().positive() }), body: z.object({ reason: z.string().min(1) }) });
    const ok = { params: { id: '7' }, body: { reason: 'x' }, query: {}, validated: {} } as unknown as Request;
    expect(run(mw, ok)).toBeUndefined();
    expect(ok.validated.params).toEqual({ id: 7 });
    const bad = run(mw, { params: { id: '0' }, body: { reason: '' }, query: {}, validated: {} } as never) as AppError;
    expect(bad.code).toBe('VALIDATION_ERROR');
    expect(bad.details?.map((d) => d.field)).toEqual(['id', 'reason']);
  });

  it('UT-LON-066 sortQuery accepts allow-listed fields with an optional minus for descending and rejects others (LON-NF06)', () => {
    const q = z.object({ sort: sortQuery(['createdAt', 'status'], '-createdAt') });
    expect(q.parse({}).sort).toEqual({ field: 'createdAt', direction: 'desc' });
    expect(q.parse({ sort: 'status' }).sort).toEqual({ field: 'status', direction: 'asc' });
    expect(q.parse({ sort: '-status' }).sort).toEqual({ field: 'status', direction: 'desc' });
    expect(q.safeParse({ sort: 'password' }).success).toBe(false);
  });
});

describe('common helpers', () => {
  it('UT-LON-067 CSV cells are quoted by RFC 4180 and formula triggers are neutralised (LON-F35, LON-F36)', () => {
    expect(escapeCsvCell('plain')).toBe('plain');
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(undefined)).toBe('');
    expect(escapeCsvCell(0)).toBe('0');
    expect(escapeCsvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(escapeCsvCell('+1')).toBe("'+1");
    expect(escapeCsvCell('@cmd')).toBe("'@cmd");
    expect(escapeCsvCell(-5)).toBe('-5'); // numbers are not text and keep their sign
    expect(toCsv(['A', 'B'], [[1, 'x\ny']])).toBe('A,B\r\n1,"x\ny"\r\n');
  });

  it('UT-LON-068 maskTail keeps the last four characters and masks the rest (LON-F35, SEC-09)', () => {
    expect(maskTail('3171010101900000')).toBe('************0000');
    expect(maskTail('1234')).toBe('****');
    expect(maskTail('12')).toBe('**');
    expect(maskTail('')).toBe('');
    expect(maskTail(null)).toBe('');
    expect(maskTail('123456', 2)).toBe('****56');
  });

  it('UT-LON-069 file type checks need a known extension with a matching MIME type and signature (LON-F05)', () => {
    expect(extensionOf('KTP.PDF')).toBe('pdf');
    expect(extensionOf('noextension')).toBe('');
    expect(isAllowedDeclaredType('a.pdf', 'application/pdf')).toBe(true);
    expect(isAllowedDeclaredType('a.pdf', 'image/png')).toBe(false);
    expect(isAllowedDeclaredType('a.exe', 'application/octet-stream')).toBe(false);
    expect(isAllowedDeclaredType('a.jpg', 'IMAGE/JPEG')).toBe(true);
    expect(matchesSignature('a.pdf', Buffer.from('%PDF-1.4'))).toBe(true);
    expect(matchesSignature('a.pdf', Buffer.from('MZ not a pdf'))).toBe(false);
    expect(matchesSignature('a.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(matchesSignature('a.jpg', Buffer.from([0xff, 0xd8]))).toBe(false);
    expect(matchesSignature('a.txt', Buffer.from('%PDF'))).toBe(false);
  });

  it('UT-LON-070 sha256Hex is deterministic and 64 hex characters long (LON-F22)', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Hex('abc')).toHaveLength(64);
    expect(sha256Hex('abd')).not.toBe(sha256Hex('abc'));
  });

  it('UT-LON-071 the logger redacts passwords, tokens and personal identifiers (LON-NF08, SEC-09)', () => {
    const lines: string[] = [];
    const sink = new Writable({ write(chunk, _enc, cb) { lines.push(String(chunk)); cb(); } });
    expect(REDACTED_PATHS).toEqual(expect.arrayContaining(['password', 'token', 'nationalId', 'mobilePhone', 'req.headers.authorization']));
    // Same options as createLogger, pointed at an in-memory sink
    const logger = pino({ level: 'info', redact: { paths: REDACTED_PATHS, censor: '[REDACTED]' } }, sink);
    logger.info({ password: 'Secret1!', token: 'abc', nationalId: '3171010101900000', event: 'x' }, 'test');
    const line = JSON.parse(lines[0]);
    expect(line.password).toBe('[REDACTED]');
    expect(line.token).toBe('[REDACTED]');
    expect(line.nationalId).toBe('[REDACTED]');
    expect(line.event).toBe('x');
  });
});

describe('config/env - configuration loader (LON-NF04)', () => {
  it('UT-LON-072 uses documented defaults when nothing is set (LON-NF04)', () => {
    const c = loadConfig({});
    expect(c).toMatchObject({ nodeEnv: 'development', port: 4000, logLevel: 'info', tzOffsetHours: 7, schedulerEnabled: true, usingPlaceholderSecret: true });
    expect(c.jwtSecret).toBe(DEV_PLACEHOLDER_JWT_SECRET);
    expect(c.corsOrigin).toBe('http://localhost:5173');
  });

  it('UT-LON-073 reads, converts and freezes the values it is given (LON-NF04)', () => {
    const c = loadConfig({ PORT: '5000', TZ_OFFSET_HOURS: '8', SCHEDULER_ENABLED: 'false', DB_FILE: ':memory:', PUBLIC_BASE_URL: 'https://x.test///', JWT_SECRET: '0123456789abcdef' });
    expect(c).toMatchObject({ port: 5000, tzOffsetHours: 8, schedulerEnabled: false, dbFile: ':memory:', publicBaseUrl: 'https://x.test', usingPlaceholderSecret: false });
    expect(Object.isFrozen(c)).toBe(true);
  });

  it('UT-LON-074 fails with a ConfigError that lists every invalid value (LON-NF04)', () => {
    try {
      loadConfig({ PORT: '99999', LOG_LEVEL: 'loud', JWT_SECRET: 'short' });
      throw new Error('expected ConfigError');
    } catch (e) {
      expect(e).toBeInstanceOf(ConfigError);
      const issues = (e as ConfigError).issues.join('\n');
      expect(issues).toContain('PORT');
      expect(issues).toContain('LOG_LEVEL');
      expect(issues).toContain('JWT_SECRET');
    }
  });

  it('UT-LON-075 production refuses a missing or placeholder JWT secret (LON-NF04, SEC-02)', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(ConfigError);
    expect(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: DEV_PLACEHOLDER_JWT_SECRET })).toThrow(ConfigError);
    expect(loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'a-real-secret-0123456789' }).nodeEnv).toBe('production');
  });
});
