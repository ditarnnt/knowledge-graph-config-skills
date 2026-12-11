import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Errors } from '../../src/common/errors';
import { asyncHandler } from '../../src/common/http';
import { createLogger } from '../../src/common/logger';
import { errorHandler } from '../../src/common/middleware/errorHandler';
import { requestId } from '../../src/common/middleware/requestId';
import { requireRole } from '../../src/common/middleware/requireRole';
import { validate } from '../../src/common/middleware/validate';

function miniApp(register: (app: express.Express) => void) {
  const logger = createLogger('silent');
  const app = express();
  app.use(requestId(logger));
  app.use(express.json());
  register(app);
  app.use(errorHandler(logger));
  return app;
}

describe('common/middleware', () => {
  it('[UT-HD-038] errorHandler hides unexpected errors behind INTERNAL_ERROR (no stack trace, no internal message)', async () => {
    const app = miniApp((a) =>
      a.get('/boom', asyncHandler(async () => {
        throw new Error('SQLITE_CONSTRAINT secret internals');
      })),
    );
    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body.error).toEqual({ code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' });
    expect(JSON.stringify(res.body)).not.toMatch(/SQLITE|stack|secret/);
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
  });

  it('[UT-HD-039] errorHandler renders AppError with its status, code, details and requestId', async () => {
    const app = miniApp((a) =>
      a.get('/conflict', () => {
        throw Errors.conflict('Already exists', [{ field: 'code', issue: 'Must be unique' }]);
      }),
    );
    const res = await request(app).get('/conflict').set('X-Request-Id', 'test-request-0001');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: 'CONFLICT', message: 'Already exists', details: [{ field: 'code', issue: 'Must be unique' }] },
      requestId: 'test-request-0001',
    });
  });

  it('[UT-HD-040] validate() reports one detail per invalid field across params, query and body', async () => {
    const app = miniApp((a) =>
      a.post(
        '/items/:id',
        validate({
          params: z.object({ id: z.coerce.number().int().positive() }),
          query: z.object({ page: z.coerce.number().int().min(1).default(1) }),
          body: z.object({ title: z.string().min(5, 'Must be at least 5 characters') }),
        }),
        (req, res) => {
          res.json({ data: req.validated });
        },
      ),
    );
    const bad = await request(app).post('/items/abc?page=0').send({ title: 'abc' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    expect(bad.body.error.details.map((d: { field: string }) => d.field).sort()).toEqual(['id', 'page', 'title']);

    const good = await request(app).post('/items/7').send({ title: 'valid title' });
    expect(good.status).toBe(200);
    expect(good.body.data).toEqual({ params: { id: 7 }, query: { page: 1 }, body: { title: 'valid title' } });
  });

  it('[UT-HD-041] requireRole returns FORBIDDEN for other roles and UNAUTHENTICATED without a user', async () => {
    const app = miniApp((a) => {
      a.use((req, _res, next) => {
        const role = req.get('X-Test-Role');
        if (role) req.user = { id: 1, role: role as 'ADMIN', name: 'Test' };
        next();
      });
      a.get('/admin-only', requireRole('ADMIN'), (_req, res) => {
        res.json({ data: 'ok' });
      });
    });
    expect((await request(app).get('/admin-only').set('X-Test-Role', 'ADMIN')).status).toBe(200);
    const forbidden = await request(app).get('/admin-only').set('X-Test-Role', 'AGENT');
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
    expect((await request(app).get('/admin-only')).status).toBe(401);
  });
});
