import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PDF, createTestContext, nid, type TestContext } from '../helpers/testApp';

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(() => ctx.cleanup());

const resultOf = async (id: number, type: string): Promise<string> => {
  const view = (await (await ctx.as('credit.01')).get(`/applications/${id}/checks`)).body.data;
  return view.checks.find((c: { checkType: string }) => c.checkType === type).result;
};

describe('Data checks (API-20..API-23)', () => {
  it('IT-LON-032 a Hit on DHN keeps the application in data checking, flags it adverse and shows the nine results (LON-F08, LON-F10)', async () => {
    const id = await ctx.inDataCheck(nid(700, '81', '31'));
    expect(await ctx.statusOf(id)).toBe('DATA_CHECK');
    const view = (await (await ctx.as('credit.01')).get(`/applications/${id}/checks`)).body.data;
    expect(view).toMatchObject({ adverseFlag: true, canProceed: false, eddRequired: false, maxRetries: 3 });
    expect(view.checks.filter((c: { result: string }) => c.result === 'HIT').map((c: { checkType: string }) => c.checkType)).toEqual(['DHN']);
    expect(view.checks).toHaveLength(9);
  });

  it('IT-LON-033 each of the nine checks can be driven to a Hit by the national-ID ending (LON-F08, LON-F09)', async () => {
    const types = ['DHN', 'CENTRAL_DEDUP', 'ICR_INTERNAL', 'DUKCAPIL', 'NPWP', 'SLIK_DEDUP', 'SLIK_RULES', 'AML', 'ICR_EXTERNAL'];
    for (let i = 0; i < types.length; i += 1) {
      const id = await ctx.inDataCheck(nid(700, `8${i + 1}`, String(40 + i)));
      expect(await resultOf(id, types[i]), types[i]).toBe('HIT');
    }
  });

  it('IT-LON-034 the Credit Analyst decides PROCEED with a reason and the application moves to verification (LON-F10)', async () => {
    const id = await ctx.inDataCheck(nid(700, '82', '51'));
    const credit = await ctx.as('credit.01');
    const noReason = await credit.post(`/applications/${id}/checks/CENTRAL_DEDUP/decision`).send({ decision: 'PROCEED', reason: ' ' });
    expect(noReason.status).toBe(400);
    const ok = await credit.post(`/applications/${id}/checks/CENTRAL_DEDUP/decision`).send({ decision: 'PROCEED', reason: 'Same customer, confirmed' });
    expect(ok.status).toBe(200);
    expect(await ctx.statusOf(id)).toBe('VERIFICATION');
    const again = await credit.post(`/applications/${id}/checks/CENTRAL_DEDUP/decision`).send({ decision: 'PROCEED', reason: 'x' });
    expect(again.status).toBe(409);
  });

  it('IT-LON-035 deciding REJECT on a Hit rejects the application with the reason (LON-F10)', async () => {
    const id = await ctx.inDataCheck(nid(700, '81', '52'));
    const credit = await ctx.as('credit.01');
    const res = await credit.post(`/applications/${id}/checks/DHN/decision`).send({ decision: 'REJECT', reason: 'On the blacklist' });
    expect(res.status).toBe(200);
    const app = (await credit.get(`/applications/${id}`)).body.data;
    expect(app.status).toBe('REJECTED');
    expect(app.rejectReason).toBe('On the blacklist');
  });

  it('IT-LON-036 a decision on a check without a Hit is 409, and only the Credit Analyst may decide (LON-F10)', async () => {
    const id = await ctx.inDataCheck(nid(700, '81', '53'));
    const credit = await ctx.as('credit.01');
    expect((await credit.post(`/applications/${id}/checks/AML/decision`).send({ decision: 'PROCEED', reason: 'x' })).status).toBe(409);
    expect((await (await ctx.as('supv.001')).post(`/applications/${id}/checks/DHN/decision`).send({ decision: 'PROCEED', reason: 'x' })).status).toBe(403);
    expect((await credit.post(`/applications/${id}/checks/NOT_A_CHECK/decision`).send({ decision: 'PROCEED', reason: 'x' })).status).toBe(400);
  });

  it('IT-LON-037 a transient Error is cleared by one retry and the application proceeds (LON-F08, LON-F09)', async () => {
    const id = await ctx.inDataCheck(nid(700, '77', '54'));
    expect(await ctx.statusOf(id)).toBe('DATA_CHECK');
    expect(await resultOf(id, 'SLIK_RULES')).toBe('ERROR');
    const retry = await (await ctx.as('credit.01')).post(`/applications/${id}/checks/SLIK_RULES/retry`);
    expect(retry.status).toBe(200);
    expect(await resultOf(id, 'SLIK_RULES')).toBe('CLEAR');
    expect(await ctx.statusOf(id)).toBe('VERIFICATION');
  });

  it('IT-LON-038 a persistent Error allows exactly three retries, the fourth is 409, then reject is allowed (LON-F08, ASM-050)', async () => {
    const id = await ctx.inDataCheck(nid(700, '97', '55'));
    const supv = await ctx.as('supv.001');
    const credit = await ctx.as('credit.01');
    const early = await credit.post(`/applications/${id}/reject`).send({ reason: 'Check unavailable' });
    expect(early.status).toBe(422);
    for (let i = 1; i <= 3; i += 1) {
      const r = await supv.post(`/applications/${id}/checks/SLIK_RULES/retry`);
      expect(r.status, `retry ${i}`).toBe(200);
      expect(r.body.data.checks.find((c: { checkType: string }) => c.checkType === 'SLIK_RULES')).toMatchObject({ result: 'ERROR', retryCount: i, retriesLeft: 3 - i });
    }
    const fourth = await supv.post(`/applications/${id}/checks/SLIK_RULES/retry`);
    expect(fourth.status).toBe(409);
    expect(fourth.body.error.details[0].issue).toBe('Retry limit reached');
    expect((await credit.post(`/applications/${id}/reject`).send({ reason: '  ' })).status).toBe(400);
    expect((await credit.post(`/applications/${id}/reject`).send({ reason: 'Check unavailable after retries' })).status).toBe(200);
    expect(await ctx.statusOf(id)).toBe('REJECTED');
  });

  it('IT-LON-039 retry on a check that is not in Error is 409 and a Sales Officer is refused (LON-F08)', async () => {
    const id = await ctx.inDataCheck(nid(700, '77', '56'));
    expect((await (await ctx.as('credit.01')).post(`/applications/${id}/checks/DHN/retry`)).status).toBe(409);
    expect((await (await ctx.as('sales.01')).post(`/applications/${id}/checks/SLIK_RULES/retry`)).status).toBe(403);
  });

  it('IT-LON-040 the retry limit follows the MAX_CHECK_RETRIES parameter (LON-F08, LON-F30)', async () => {
    const admin = await ctx.as('bizadmin');
    expect((await admin.put('/parameters/MAX_CHECK_RETRIES').send({ value: 1 })).status).toBe(200);
    try {
      const id = await ctx.inDataCheck(nid(700, '97', '57'));
      const supv = await ctx.as('supv.001');
      expect((await supv.post(`/applications/${id}/checks/SLIK_RULES/retry`)).status).toBe(200);
      expect((await supv.post(`/applications/${id}/checks/SLIK_RULES/retry`)).status).toBe(409);
    } finally {
      await admin.put('/parameters/MAX_CHECK_RETRIES').send({ value: 3 });
    }
  });

  it('IT-LON-041 check actions are refused outside data checking (LON-F08)', async () => {
    const id = await ctx.inCredit(nid(700, '00', '58'));
    const res = await (await ctx.as('credit.01')).post(`/applications/${id}/checks/DHN/retry`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });
});

describe('Enhanced due diligence (API-24, API-25)', () => {
  async function amlHit(mid: string): Promise<{ id: number; edd: string }> {
    const id = await ctx.inDataCheck(nid(700, '88', mid));
    for (const user of ['edd.001', 'edd.002']) {
      const tasks = (await (await ctx.as(user)).get('/tasks')).body.data as Array<{ applicationId: number; taskType: string; assigneeId: number }>;
      if (tasks.some((t) => t.applicationId === id && t.taskType === 'EDD')) return { id, edd: user };
    }
    throw new Error('no EDD task found');
  }

  it('IT-LON-042 an AML Hit creates one EDD task for an EDD Officer and requires EDD before proceeding (LON-F11)', async () => {
    const { id } = await amlHit('61');
    const view = (await (await ctx.as('credit.01')).get(`/applications/${id}/checks`)).body.data;
    expect(view).toMatchObject({ eddRequired: true, eddCompleted: false, canProceed: false, adverseFlag: true });
    const credit = await ctx.as('credit.01');
    await credit.post(`/applications/${id}/checks/AML/decision`).send({ decision: 'PROCEED', reason: 'Name only similar' });
    expect(await ctx.statusOf(id)).toBe('DATA_CHECK');
  });

  it('IT-LON-043 EDD cannot be completed without a document, then completes after upload and unblocks the decision (LON-F11)', async () => {
    const { id, edd } = await amlHit('62');
    const officer = await ctx.as(edd);
    const none = await officer.post(`/applications/${id}/edd/complete`).send({ note: 'done' });
    expect(none.status).toBe(400);
    expect(none.body.error.details[0].issue).toContain('Upload at least one EDD document');
    const bad = await officer.upload(`/applications/${id}/edd/documents`, Buffer.from('MZ'), 'edd.pdf', 'application/pdf');
    expect(bad.status).toBe(415);
    expect((await officer.upload(`/applications/${id}/edd/documents`, PDF, 'edd.pdf', 'application/pdf')).status).toBe(201);
    expect((await officer.post(`/applications/${id}/edd/complete`).send({ note: 'done' })).status).toBe(200);
    const credit = await ctx.as('credit.01');
    expect((await credit.post(`/applications/${id}/checks/AML/decision`).send({ decision: 'PROCEED', reason: 'Cleared after EDD' })).status).toBe(200);
    expect(await ctx.statusOf(id)).toBe('VERIFICATION');
  });

  it('IT-LON-044 only the assigned EDD Officer can upload or complete, and the Sales Officer does not see EDD documents (LON-F11)', async () => {
    const { id, edd } = await amlHit('63');
    const other = edd === 'edd.001' ? 'edd.002' : 'edd.001';
    expect((await (await ctx.as(other)).post(`/applications/${id}/edd/complete`).send({ note: 'x' })).status).toBe(403);
    expect((await (await ctx.as(other)).upload(`/applications/${id}/edd/documents`, PDF, 'edd.pdf', 'application/pdf')).status).toBeGreaterThanOrEqual(403);
    await (await ctx.as(edd)).upload(`/applications/${id}/edd/documents`, PDF, 'edd.pdf', 'application/pdf');
    const credit = (await (await ctx.as('credit.01')).get(`/applications/${id}/documents`)).body.data as Array<{ docType: string }>;
    expect(credit.some((d) => d.docType === 'EDD')).toBe(true);
    const sales = (await (await ctx.as('sales.01')).get(`/applications/${id}/documents`)).body.data as Array<{ docType: string }>;
    expect(sales.some((d) => d.docType === 'EDD')).toBe(false);
  });
});

describe('Verification (API-26..API-29)', () => {
  it('IT-LON-045 the strategy for the Corporate Client requires document, income, phone and SLIK; site and other are optional (LON-F12)', async () => {
    const id = await ctx.inDataCheck(nid(700, '00', '71'));
    const view = (await (await ctx.as('verif.01')).get(`/applications/${id}/verification`)).body.data;
    expect(view.items.map((i: { verificationType: string; requirement: string }) => `${i.verificationType}:${i.requirement}`)).toEqual([
      'DOCUMENT:REQUIRED', 'INCOME:REQUIRED', 'PHONE:REQUIRED', 'SLIK:REQUIRED',
    ]);
    expect(view.overallResult).toBeNull();
  });

  it('IT-LON-046 an optional verification can be added once; a duplicate and an unknown type are refused (LON-F12)', async () => {
    const id = await ctx.inDataCheck(nid(700, '00', '72'));
    const verif = await ctx.as('verif.01');
    const add = await verif.post(`/applications/${id}/verification/optional`).send({ type: 'SITE' });
    expect(add.status).toBe(200);
    expect(add.body.data.items.map((i: { verificationType: string }) => i.verificationType)).toContain('SITE');
    expect((await verif.post(`/applications/${id}/verification/optional`).send({ type: 'SITE' })).status).toBe(409);
    expect((await verif.post(`/applications/${id}/verification/optional`).send({ type: 'DRONE' })).status).toBe(400);
  });

  it('IT-LON-047 recording all as Passed gives Verified and moves the application to credit (LON-F13, LON-F14)', async () => {
    const id = await ctx.inCredit(nid(700, '00', '73'));
    const app = (await (await ctx.as('credit.01')).get(`/applications/${id}`)).body.data;
    expect(app).toMatchObject({ status: 'CREDIT', verificationResult: 'VERIFIED' });
  });

  it('IT-LON-048 Failed and Inconclusive need a note, and one Failed result rejects the application automatically (LON-F13, LON-F14)', async () => {
    const id = await ctx.inDataCheck(nid(700, '00', '74'));
    const verif = await ctx.as('verif.01');
    const noNote = await verif.put(`/applications/${id}/verification/DOCUMENT`).send({ result: 'FAILED', note: '' });
    expect(noNote.status).toBe(400);
    for (const t of ['DOCUMENT', 'INCOME', 'PHONE']) {
      await verif.put(`/applications/${id}/verification/${t}`).send({ result: 'PASSED', note: '' });
    }
    expect(await ctx.statusOf(id)).toBe('VERIFICATION');
    expect((await verif.put(`/applications/${id}/verification/SLIK`).send({ result: 'FAILED', note: 'Collectability 5' })).status).toBe(200);
    const app = (await (await ctx.as('credit.01')).get(`/applications/${id}`)).body.data;
    expect(app.status).toBe('REJECTED');
    expect(app.rejectReason).toBe('Verification failed');
  });

  it('IT-LON-049 an Inconclusive result is referred; the Credit Analyst finalises it with a reason (LON-F14)', async () => {
    const id = await ctx.inDataCheck(nid(700, '00', '75'));
    const verif = await ctx.as('verif.01');
    await verif.put(`/applications/${id}/verification/DOCUMENT`).send({ result: 'INCONCLUSIVE', note: 'Photo is blurred' });
    for (const t of ['INCOME', 'PHONE', 'SLIK']) await verif.put(`/applications/${id}/verification/${t}`).send({ result: 'PASSED', note: '' });
    const credit = await ctx.as('credit.01');
    const referred = (await credit.get(`/applications/${id}/verification`)).body.data;
    expect(referred.overallResult).toBe('REFER');
    expect(await ctx.statusOf(id)).toBe('VERIFICATION');
    const locked = await verif.put(`/applications/${id}/verification/DOCUMENT`).send({ result: 'PASSED', note: '' });
    expect(locked.status).toBe(409);
    expect((await credit.post(`/applications/${id}/verification/finalise`).send({ result: 'VERIFIED', reason: '' })).status).toBe(400);
    expect((await credit.post(`/applications/${id}/verification/finalise`).send({ result: 'VERIFIED', reason: 'Documents seen in person' })).status).toBe(200);
    expect(await ctx.statusOf(id)).toBe('CREDIT');
  });

  it('IT-LON-050 finalise is refused unless the result is referred, and only the Credit Analyst may finalise (LON-F14)', async () => {
    const id = await ctx.inDataCheck(nid(700, '00', '76'));
    expect((await (await ctx.as('credit.01')).post(`/applications/${id}/verification/finalise`).send({ result: 'VERIFIED', reason: 'x' })).status).toBe(409);
    expect((await (await ctx.as('verif.01')).post(`/applications/${id}/verification/finalise`).send({ result: 'VERIFIED', reason: 'x' })).status).toBe(403);
  });

  it('IT-LON-051 only the Verification Officer can record, and an unknown type is 400 (LON-F13)', async () => {
    const id = await ctx.inDataCheck(nid(700, '00', '77'));
    expect((await (await ctx.as('credit.01')).put(`/applications/${id}/verification/DOCUMENT`).send({ result: 'PASSED', note: '' })).status).toBe(403);
    expect((await (await ctx.as('verif.01')).put(`/applications/${id}/verification/FACEBOOK`).send({ result: 'PASSED', note: '' })).status).toBe(400);
  });

  it('IT-LON-052 the Business Administrator can change the strategy and the new rule applies to the next application (LON-F12, LON-F30)', async () => {
    const admin = await ctx.as('bizadmin');
    expect((await admin.put('/settings/verification-strategy/SITE').send({ requirement: 'REQUIRED' })).status).toBe(200);
    try {
      const id = await ctx.inDataCheck(nid(700, '00', '78'));
      const view = (await (await ctx.as('verif.01')).get(`/applications/${id}/verification`)).body.data;
      expect(view.items.map((i: { verificationType: string }) => i.verificationType)).toContain('SITE');
      expect((await admin.put('/settings/verification-strategy/SITE').send({ requirement: 'MAYBE' })).status).toBe(400);
      expect((await (await ctx.as('credit.01')).get('/settings/verification-strategy')).status).toBe(403);
    } finally {
      await admin.put('/settings/verification-strategy/SITE').send({ requirement: 'OPTIONAL' });
    }
  });
});
