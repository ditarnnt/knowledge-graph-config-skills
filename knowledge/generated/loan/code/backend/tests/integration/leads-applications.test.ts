import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PDF, createTestContext, nid, type TestContext } from '../helpers/testApp';

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(() => ctx.cleanup());

const csv = (rows: string[]) => Buffer.from(['full_name,national_id,mobile_phone,employer_name', ...rows].join('\n'));

describe('Leads (API-06..API-09)', () => {
  it('IT-LON-014 uploads a lead file, loads valid rows and returns rejected rows with reasons incl. duplicates (LON-F02)', async () => {
    const sales = await ctx.as('sales.01');
    const res = await sales.upload('/leads/upload', csv([
      'Andi Pratama,3171010101900101,081200000101,PT A',
      'Bad Id,123,081200000102,PT B',
      'Andi Pratama,3171010101900101,081200000101,PT A',
      'Citra Dewi,3171010101900103,081200000103,PT C',
    ]), 'leads.csv', 'text/csv');
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ totalRows: 4, loadedRows: 2, rejectedRows: 2 });
    expect(res.body.data.rejected.map((r: { reason: string }) => r.reason)).toEqual(['National ID must be 16 digits', 'Duplicate lead']);
    const csvRes = await sales.get(`/lead-uploads/${res.body.data.uploadId}/rejected.csv`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text.split('\r\n')[0]).toBe('row,full_name,national_id,mobile_phone,employer_name,reason');
  });

  it('IT-LON-015 refuses a file with a wrong header, no rows, a wrong extension or a missing file (LON-F02)', async () => {
    const sales = await ctx.as('sales.01');
    const wrongHeader = await sales.upload('/leads/upload', Buffer.from('name,id\nA,1\n'), 'x.csv', 'text/csv');
    expect(wrongHeader.status).toBe(400);
    expect(wrongHeader.body.error.details[0].issue).toContain('Header must be');
    const empty = await sales.upload('/leads/upload', csv([]), 'x.csv', 'text/csv');
    expect(empty.status).toBe(400);
    expect(empty.body.error.details[0].issue).toBe('The file has no data rows');
    const wrongType = await sales.upload('/leads/upload', Buffer.from('x'), 'x.txt', 'text/plain');
    expect(wrongType.status).toBeGreaterThanOrEqual(400);
    const noFile = await sales.post('/leads/upload');
    expect(noFile.status).toBe(400);
    const tooMany = await sales.upload('/leads/upload', csv(Array.from({ length: 501 }, (_, i) => `Name ${i},31710101019${String(i).padStart(5, '0')},0812000${String(i).padStart(5, '0')},PT`)), 'x.csv', 'text/csv');
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.details[0].issue).toBe('At most 500 rows are allowed');
  });

  it('IT-LON-016 lists own leads masked with search and status filter, and the supervisor sees all (LON-F03)', async () => {
    const own = await (await ctx.as('sales.01')).get('/leads');
    expect(own.body.meta.total).toBe(2);
    expect(own.body.data[0].nationalId).toMatch(/^\*+\d{4}$/);
    expect(own.body.data[0].mobilePhone).toMatch(/^\*+\d{4}$/);
    const other = await (await ctx.as('sales.02')).get('/leads');
    expect(other.body.meta.total).toBe(0);
    const supv = await (await ctx.as('supv.001')).get('/leads');
    expect(supv.body.meta.total).toBe(2);
    expect((await (await ctx.as('sales.01')).get('/leads?q=Citra')).body.meta.total).toBe(1);
    expect((await (await ctx.as('sales.01')).get('/leads?status=APPLIED')).body.meta.total).toBe(0);
    expect((await (await ctx.as('sales.01')).get('/leads?status=BAD')).status).toBe(400);
  });

  it('IT-LON-017 starts an application from a lead once; a second start is 409 and another officer gets 404 (LON-F03, LON-F04)', async () => {
    const sales = await ctx.as('sales.01');
    const lead = (await sales.get('/leads?q=Citra')).body.data[0];
    expect((await (await ctx.as('sales.02')).post(`/leads/${lead.id}/start-application`)).status).toBe(404);
    const started = await sales.post(`/leads/${lead.id}/start-application`);
    expect(started.status).toBe(201);
    expect(started.body.data.applicationNo).toMatch(/^APP-2026-\d{6}$/);
    const app = (await sales.get(`/applications/${started.body.data.applicationId}`)).body.data;
    expect(app.status).toBe('DRAFT');
    expect(app.applicant.fullName).toBe('Citra Dewi');
    expect(app.applicant.employerName).toBe('PT C');
    expect(app.applicant.nationalId).toBe('3171010101900103');
    expect((await sales.post(`/leads/${lead.id}/start-application`)).status).toBe(409);
    expect((await sales.get('/leads?status=APPLIED')).body.meta.total).toBe(1);
  });

  it('IT-LON-018 only a Sales Officer can upload and start applications (LON-F02)', async () => {
    expect((await (await ctx.as('supv.001')).upload('/leads/upload', csv(['A B C,3171010101900199,081200000199,PT']), 'x.csv', 'text/csv')).status).toBe(403);
    expect((await (await ctx.as('credit.01')).get('/leads')).status).toBe(403);
  });
});

describe('Applications: create, edit, documents, submit (API-10..API-13, API-17..API-19)', () => {
  it('IT-LON-019 creates a Draft with a numbered application and fixed product, segment and request type (LON-F04)', async () => {
    const sales = await ctx.as('sales.01');
    const res = await sales.post('/applications');
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'DRAFT', product: 'Fleksi Aktif', requestType: 'NEW_BOOKING', segment: 'CORPORATE_CLIENT', channel: 'Sales Officer' });
    expect(res.body.data.applicationNo).toMatch(/^APP-2026-\d{6}$/);
    expect(res.body.data.allowedActions).toContain('SUBMIT');
    expect((await (await ctx.as('credit.01')).post('/applications')).status).toBe(403);
  });

  it('IT-LON-020 saves partial data, rejects invalid fields with details and refuses unknown fields (LON-F04, LON-NF02)', async () => {
    const sales = await ctx.as('sales.01');
    const id = (await sales.post('/applications')).body.data.id;
    const part = await sales.put(`/applications/${id}`).send({ fullName: 'Budi Santoso' });
    expect(part.status).toBe(200);
    expect(part.body.data.applicant.fullName).toBe('Budi Santoso');
    const bad = await sales.put(`/applications/${id}`).send({ nationalId: '123', monthlyIncome: -1 });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.map((d: { field: string }) => d.field)).toEqual(['nationalId', 'monthlyIncome']);
    const unknown = await sales.put(`/applications/${id}`).send({ ownerId: 5 });
    expect(unknown.status).toBe(400);
    const after = await sales.get(`/applications/${id}`);
    expect(after.body.data.applicant.nationalId).toBeNull();
  });

  it('IT-LON-021 only the owning Sales Officer can edit, and not after submit (LON-F04)', async () => {
    const id = await ctx.submitted(nid(700, '00', '22'));
    const sales = await ctx.as('sales.01');
    const edit = await sales.put(`/applications/${id}`).send({ position: 'Manager' });
    expect(edit.status).toBe(409);
    expect(edit.body.error.code).toBe('INVALID_STATE_TRANSITION');
    const other = await (await ctx.as('sales.02')).put(`/applications/${id}`).send({ position: 'Manager' });
    expect(other.status).toBe(404);
  });

  it('IT-LON-022 uploads the five documents, replaces one and keeps history with one current flag (LON-F05)', async () => {
    const sales = await ctx.as('sales.01');
    const id = (await sales.post('/applications')).body.data.id;
    const first = await sales.upload(`/applications/${id}/documents`, PDF, 'ktp.pdf', 'application/pdf', { docType: 'KTP' });
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({ docType: 'KTP', originalName: 'ktp.pdf', isCurrent: true });
    const second = await sales.upload(`/applications/${id}/documents`, PDF, 'ktp-new.pdf', 'application/pdf', { docType: 'KTP' });
    expect(second.status).toBe(201);
    const list = (await sales.get(`/applications/${id}/documents`)).body.data as Array<{ originalName: string; isCurrent: boolean }>;
    expect(list).toHaveLength(2);
    expect(list.filter((d) => d.isCurrent).map((d) => d.originalName)).toEqual(['ktp-new.pdf']);
  });

  it('IT-LON-023 refuses a wrong type, a fake PDF signature, an unknown document type and an oversize file (LON-F05, LON-NF02)', async () => {
    const sales = await ctx.as('sales.01');
    const id = (await sales.post('/applications')).body.data.id;
    const exe = await sales.upload(`/applications/${id}/documents`, Buffer.from('MZ'), 'virus.exe', 'application/octet-stream', { docType: 'KTP' });
    expect(exe.status).toBe(415);
    const fake = await sales.upload(`/applications/${id}/documents`, Buffer.from('MZ not a pdf'), 'fake.pdf', 'application/pdf', { docType: 'KTP' });
    expect(fake.status).toBe(415);
    expect(fake.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    const kind = await sales.upload(`/applications/${id}/documents`, PDF, 'a.pdf', 'application/pdf', { docType: 'SELFIE' });
    expect(kind.status).toBe(400);
    const big = await sales.upload(`/applications/${id}/documents`, Buffer.concat([PDF, Buffer.alloc(6 * 1024 * 1024)]), 'big.pdf', 'application/pdf', { docType: 'KTP' });
    expect(big.status).toBe(413);
    expect((await sales.get(`/applications/${id}/documents`)).body.data).toHaveLength(0);
  });

  it('IT-LON-024 downloads a stored document and a missing document is 404 (LON-F05)', async () => {
    const id = await ctx.draft(nid(700, '00', '23'));
    const credit = await ctx.as('credit.01');
    const docs = (await (await ctx.as('sales.01')).get(`/applications/${id}/documents`)).body.data;
    const dl = await credit.get(`/applications/${id}/documents/${docs[0].id}/download`);
    expect(dl.status).toBe(200);
    expect(dl.headers['content-disposition']).toContain('attachment');
    expect((await credit.get(`/applications/${id}/documents/99999/download`)).status).toBe(404);
  });

  it('IT-LON-025 submit lists every missing item and succeeds when data and documents are complete (LON-F06)', async () => {
    const sales = await ctx.as('sales.01');
    const id = (await sales.post('/applications')).body.data.id;
    const incomplete = await sales.post(`/applications/${id}/submit`);
    expect(incomplete.status).toBe(400);
    expect(incomplete.body.error.message).toBe('Application is incomplete');
    const fields = incomplete.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['fullName', 'nationalId', 'monthlyIncome', 'ktp', 'bankStatement']));
    const done = await ctx.submitted(nid(700, '00', '24'));
    expect(await ctx.statusOf(done)).toBe('SUBMITTED');
  });

  it('IT-LON-026 submit is refused for another officer and for a status other than Draft or Returned (LON-F06)', async () => {
    const id = await ctx.draft(nid(700, '00', '25'));
    expect((await (await ctx.as('sales.02')).post(`/applications/${id}/submit`)).status).toBe(404);
    await (await ctx.as('sales.01')).post(`/applications/${id}/submit`);
    const again = await (await ctx.as('sales.01')).post(`/applications/${id}/submit`);
    expect(again.status).toBe(409);
  });
});

describe('Sales Supervisor review (API-14, API-15)', () => {
  it('IT-LON-027 forwarding runs the nine checks at once and all-Clear moves the application on to verification (LON-F07, LON-F08, LON-F09)', async () => {
    const id = await ctx.inDataCheck(nid(700, '00', '26'));
    expect(await ctx.statusOf(id)).toBe('VERIFICATION');
    const checks = (await (await ctx.as('credit.01')).get(`/applications/${id}/checks`)).body.data;
    expect(checks.checks).toHaveLength(9);
    expect(checks.checks.every((c: { result: string }) => c.result === 'CLEAR')).toBe(true);
    expect(checks.canProceed).toBe(true);
  });

  it('IT-LON-028 returning needs a reason, sends the application back, and the officer can resubmit (LON-F07)', async () => {
    const id = await ctx.submitted(nid(700, '00', '27'));
    const supv = await ctx.as('supv.001');
    const noReason = await supv.post(`/applications/${id}/review`).send({ decision: 'RETURN' });
    expect(noReason.status).toBe(400);
    expect(noReason.body.error.details[0].field).toBe('reason');
    expect((await supv.post(`/applications/${id}/review`).send({ decision: 'RETURN', reason: 'Payslip is unreadable' })).status).toBe(200);
    expect(await ctx.statusOf(id)).toBe('RETURNED');
    const sales = await ctx.as('sales.01');
    expect((await sales.put(`/applications/${id}`).send({ position: 'Senior Staff' })).status).toBe(200);
    expect((await sales.post(`/applications/${id}/submit`)).status).toBe(200);
    expect(await ctx.statusOf(id)).toBe('SUBMITTED');
  });

  it('IT-LON-029 only a Sales Supervisor can review, and an unknown decision is refused (LON-F07)', async () => {
    const id = await ctx.submitted(nid(700, '00', '28'));
    expect((await (await ctx.as('credit.01')).post(`/applications/${id}/review`).send({ decision: 'FORWARD' })).status).toBe(403);
    expect((await (await ctx.as('sales.01')).post(`/applications/${id}/review`).send({ decision: 'FORWARD' })).status).toBe(403);
    expect((await (await ctx.as('supv.001')).post(`/applications/${id}/review`).send({ decision: 'MAYBE' })).status).toBe(400);
  });

  it('IT-LON-030 review is refused in a status other than Submitted (LON-F07)', async () => {
    const id = await ctx.draft(nid(700, '00', '29'));
    const res = await (await ctx.as('supv.001')).post(`/applications/${id}/review`).send({ decision: 'FORWARD' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('IT-LON-031 the history is a timeline of every status change with the actor, oldest first (LON-F37)', async () => {
    const id = await ctx.inCredit(nid(700, '00', '30'));
    const history = (await (await ctx.as('credit.01')).get(`/applications/${id}/history`)).body.data as Array<{ fromStatus: string | null; toStatus: string }>;
    expect(history.map((h) => h.toStatus)).toEqual(['DRAFT', 'SUBMITTED', 'DATA_CHECK', 'VERIFICATION', 'CREDIT']);
    expect(history[0].fromStatus).toBeNull();
    expect(history[1].fromStatus).toBe('DRAFT');
  });
});
