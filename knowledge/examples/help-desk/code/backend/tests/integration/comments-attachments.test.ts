import { existsSync, readdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/testApp';

const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('1 0 obj << >> endobj\n%%EOF\n')]);
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe('Comments and attachments (/api/v1/tickets/:ticketId/...)', () => {
  let ctx: TestContext;
  let ticketId: number;
  beforeAll(async () => {
    ctx = await createTestContext(); // MAX_UPLOAD_MB=1, ALLOWED_UPLOAD_TYPES=pdf,png,jpg,jpeg
    ticketId = (await ctx.createTicket()).id;
  });
  afterAll(() => ctx.cleanup());

  it('[IT-HD-028] requester and supervisor add comments; list is chronological; COMMENT_ADDED is audited', async () => {
    const requester = await ctx.as('requester');
    const created = await requester.post(`/api/v1/tickets/${ticketId}/comments`).send({ body: 'It happens after lunch every day.' });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ ticketId, authorName: 'Alice Requester', authorRole: 'REQUESTER' });
    ctx.clock.advanceHours(1);
    await (await ctx.as('supervisor')).post(`/api/v1/tickets/${ticketId}/comments`).send({ body: 'Thanks, we will look at it.' });

    const list = await requester.get(`/api/v1/tickets/${ticketId}/comments`);
    expect(list.body.data.map((c: { authorName: string }) => c.authorName)).toEqual(['Alice Requester', 'Sari Supervisor']);
    const history = await requester.get(`/api/v1/tickets/${ticketId}/history`);
    expect(history.body.data.filter((e: { action: string }) => e.action === 'COMMENT_ADDED')).toHaveLength(2);
  });

  it('[IT-HD-029] comment rules: empty body 400, admin 403, other requester 403, closed ticket 409', async () => {
    expect((await (await ctx.as('requester')).post(`/api/v1/tickets/${ticketId}/comments`).send({ body: '' })).status).toBe(400);
    expect((await (await ctx.as('admin')).post(`/api/v1/tickets/${ticketId}/comments`).send({ body: 'hi' })).status).toBe(403);
    expect((await (await ctx.as('requester2')).post(`/api/v1/tickets/${ticketId}/comments`).send({ body: 'hi' })).status).toBe(403);

    const rejected = await ctx.createTicket({ title: 'Will be rejected soon' });
    await (await ctx.as('supervisor')).post(`/api/v1/tickets/${rejected.id}/transitions`).send({ toStatus: 'REJECTED', remarks: 'Not an IT issue' });
    const res = await (await ctx.as('requester')).post(`/api/v1/tickets/${rejected.id}/comments`).send({ body: 'Why?' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('[IT-HD-030] uploads a PDF (201), lists it without internal fields, downloads identical bytes, audits ATTACHMENT_ADDED', async () => {
    const requester = await ctx.as('requester');
    const res = await requester.post(`/api/v1/tickets/${ticketId}/attachments`).attach('file', PDF, { filename: 'error-report.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ ticketId, originalName: 'error-report.pdf', mimeType: 'application/pdf', sizeBytes: PDF.length });
    expect(res.body.data).not.toHaveProperty('storedName');

    const list = await requester.get(`/api/v1/tickets/${ticketId}/attachments`);
    expect(list.body.data).toHaveLength(1);

    const download = await requester
      .get(`/api/v1/tickets/${ticketId}/attachments/${res.body.data.id}/download`)
      .buffer(true)
      .parse((r, cb) => {
        const chunks: Buffer[] = [];
        r.on('data', (c: Buffer) => chunks.push(c));
        r.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(download.status).toBe(200);
    expect(download.headers['content-disposition']).toContain('error-report.pdf');
    expect(Buffer.compare(download.body as Buffer, PDF)).toBe(0);

    const history = await requester.get(`/api/v1/tickets/${ticketId}/history`);
    expect(history.body.data.some((e: { action: string }) => e.action === 'ATTACHMENT_ADDED')).toBe(true);
  });

  it('[IT-HD-031] rejects a file larger than MAX_UPLOAD_MB with 413 FILE_TOO_LARGE', async () => {
    const big = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(1024 * 1024 + 10, 0x20)]);
    const res = await (await ctx.as('requester'))
      .post(`/api/v1/tickets/${ticketId}/attachments`)
      .attach('file', big, { filename: 'big.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('[IT-HD-032] rejects a type not in ALLOWED_UPLOAD_TYPES with 415 UNSUPPORTED_FILE_TYPE', async () => {
    const res = await (await ctx.as('requester'))
      .post(`/api/v1/tickets/${ticketId}/attachments`)
      .attach('file', Buffer.from('echo hello'), { filename: 'script.sh', contentType: 'text/plain' });
    expect(res.status).toBe(415);
    expect(res.body.error).toMatchObject({ code: 'UNSUPPORTED_FILE_TYPE', message: 'Unsupported file type. Allowed types: pdf, png, jpg, jpeg' });
  });

  it('[IT-HD-033] rejects spoofed content (".png" that is not a PNG) with 415 and removes the stored file', async () => {
    const before = readdirSync(ctx.uploadDir).length;
    const res = await (await ctx.as('requester'))
      .post(`/api/v1/tickets/${ticketId}/attachments`)
      .attach('file', Buffer.from('definitely not an image'), { filename: 'photo.png', contentType: 'image/png' });
    expect(res.status).toBe(415);
    expect(readdirSync(ctx.uploadDir).length).toBe(before);
    // a real PNG header passes
    const ok = await (await ctx.as('requester'))
      .post(`/api/v1/tickets/${ticketId}/attachments`)
      .attach('file', Buffer.concat([PNG_SIGNATURE, Buffer.alloc(32)]), { filename: 'screen.png', contentType: 'image/png' });
    expect(ok.status).toBe(201);
  });

  it('[IT-HD-034] upload without a file returns 400; a user without access gets 403 and nothing is kept on disk', async () => {
    const none = await (await ctx.as('requester')).post(`/api/v1/tickets/${ticketId}/attachments`).field('note', 'no file');
    expect(none.status).toBe(400);
    expect(none.body.error.details).toEqual([{ field: 'file', issue: 'Required' }]);

    const before = readdirSync(ctx.uploadDir).length;
    const denied = await (await ctx.as('requester2'))
      .post(`/api/v1/tickets/${ticketId}/attachments`)
      .attach('file', PDF, { filename: 'x.pdf', contentType: 'application/pdf' });
    expect(denied.status).toBe(403);
    expect(readdirSync(ctx.uploadDir).length).toBe(before);
    expect(existsSync(ctx.uploadDir)).toBe(true);
  });
});
