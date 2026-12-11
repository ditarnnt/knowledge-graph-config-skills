import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, nid, type TestContext } from '../helpers/testApp';

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(() => ctx.cleanup());

describe('Credit assessment (API-30..API-35)', () => {
  it('IT-LON-053 shows TOB with five criteria, limit, instalment, score, risk band and tier (LON-F15, LON-F16, LON-F18)', async () => {
    const id = await ctx.inCredit(nid(700, '00', '31'));
    const c = (await (await ctx.as('credit.01')).get(`/applications/${id}/credit`)).body.data;
    expect(c.tob.result).toBe('PASS');
    expect(c.tob.criteria).toHaveLength(5);
    expect(c).toMatchObject({
      calculatedLimit: 30_000_000, effectiveLimit: 30_000_000, instalment: 1_412_204, annualRate: 12, score: 700,
      riskBand: 'B', scoreError: false, tier: 2, canSendToApproval: true, blockers: [],
      limitRange: { min: 24_000_000, max: 30_000_000 }, structure: { amount: 30_000_000, tenorMonths: 24 },
    });
  });

  it('IT-LON-054 the score and the band follow the national ID: 760 gives band A and 440 gives band D (LON-F18)', async () => {
    const a = await ctx.inCredit(nid(760, '00', '32'));
    const d = await ctx.inCredit(nid(440, '00', '33'));
    const credit = await ctx.as('credit.01');
    expect((await credit.get(`/applications/${a}/credit`)).body.data).toMatchObject({ score: 760, riskBand: 'A' });
    expect((await credit.get(`/applications/${d}/credit`)).body.data).toMatchObject({ score: 440, riskBand: 'D' });
  });

  it('IT-LON-055 low income fails TOB, blocks send-to-approval and allows reject with a reason (LON-F15)', async () => {
    const id = await ctx.inCredit(nid(700, '00', '34'), { monthlyIncome: 2_000_000, monthlyObligations: 0, requestedAmount: 5_000_000, tenorMonths: 12 });
    const credit = await ctx.as('credit.01');
    const view = (await credit.get(`/applications/${id}/credit`)).body.data;
    expect(view.tob.result).toBe('FAIL');
    expect(view.tob.criteria.filter((c: { result: string }) => c.result === 'FAIL').map((c: { criterion: string }) => c.criterion)).toEqual(['INCOME']);
    expect(view.canSendToApproval).toBe(false);
    const send = await credit.post(`/applications/${id}/credit/send-to-approval`);
    expect(send.status).toBe(422);
    expect(send.body.error.details.length).toBeGreaterThan(0);
    expect((await credit.post(`/applications/${id}/credit/reject`).send({ reason: '' })).status).toBe(400);
    expect((await credit.post(`/applications/${id}/credit/reject`).send({ reason: 'TOB failed: income' })).status).toBe(200);
    expect(await ctx.statusOf(id)).toBe('REJECTED');
  });

  it('IT-LON-056 obligations that use up the repayment capacity give limit 0 and block approval (LON-F16)', async () => {
    const id = await ctx.inCredit(nid(700, '00', '35'), { monthlyIncome: 5_000_000, monthlyObligations: 2_500_000 });
    const credit = await ctx.as('credit.01');
    const view = (await credit.get(`/applications/${id}/credit`)).body.data;
    expect(view.calculatedLimit).toBe(0);
    expect((await credit.post(`/applications/${id}/credit/send-to-approval`)).status).toBe(422);
    expect((await credit.post(`/applications/${id}/credit/reject`).send({ reason: 'No repayment capacity' })).status).toBe(200);
  });

  it('IT-LON-057 reject on the credit page is refused when TOB passed and there is capacity (LON-F15, RF-029)', async () => {
    const id = await ctx.inCredit(nid(700, '00', '36'));
    const res = await (await ctx.as('credit.01')).post(`/applications/${id}/credit/reject`).send({ reason: 'I do not like it' });
    expect(res.status).toBe(422);
    expect(await ctx.statusOf(id)).toBe('CREDIT');
  });

  it('IT-LON-058 adjusts the limit inside the range, refuses values outside it and needs a reason (LON-F17)', async () => {
    const id = await ctx.inCredit(nid(700, '00', '37'));
    const credit = await ctx.as('credit.01');
    expect((await credit.post(`/applications/${id}/credit/limit`).send({ limit: 27_000_000, reason: '' })).status).toBe(400);
    const above = await credit.post(`/applications/${id}/credit/limit`).send({ limit: 99_000_000, reason: 'x' });
    expect(above.status).toBe(422);
    expect(above.body.error.details[0].issue).toBe('Must be between 0 and 30000000');
    const below = await credit.post(`/applications/${id}/credit/limit`).send({ limit: 20_000_000, reason: 'x' });
    expect(below.status).toBe(422);
    expect(below.body.error.message).toBe('The limit is outside the allowed adjustment range');
    expect((await credit.post(`/applications/${id}/credit/limit`).send({ limit: 24_000_000, reason: 'Boundary' })).status).toBe(200);
    expect((await credit.post(`/applications/${id}/credit/limit`).send({ limit: 23_999_999, reason: 'Boundary' })).status).toBe(422);
    expect((await credit.post(`/applications/${id}/credit/limit`).send({ limit: 27_000_000.5, reason: 'x' })).status).toBe(400);
    const view = (await credit.get(`/applications/${id}/credit`)).body.data;
    expect(view).toMatchObject({ adjustedLimit: 24_000_000, effectiveLimit: 24_000_000 });
  });

  it('IT-LON-059 adjusts the structure: amount within the limit and tenor within the product range, instalment recalculated (LON-F17)', async () => {
    const id = await ctx.inCredit(nid(700, '00', '38'));
    const credit = await ctx.as('credit.01');
    expect((await credit.post(`/applications/${id}/credit/structure`).send({ amount: 31_000_000, tenor: 24, reason: 'x' })).status).toBe(422);
    expect((await credit.post(`/applications/${id}/credit/structure`).send({ amount: 20_000_000, tenor: 61, reason: 'x' })).status).toBe(422);
    expect((await credit.post(`/applications/${id}/credit/structure`).send({ amount: 20_000_000, tenor: 5, reason: 'x' })).status).toBe(422);
    expect((await credit.post(`/applications/${id}/credit/structure`).send({ amount: 20_000_000, tenor: 30, reason: '' })).status).toBe(400);
    const ok = await credit.post(`/applications/${id}/credit/structure`).send({ amount: 20_000_000, tenor: 30, reason: 'Customer wish' });
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ structure: { amount: 20_000_000, tenorMonths: 30 }, instalment: 774_962 });
  });

  it('IT-LON-060 a scoring Error blocks send-to-approval and a retry that fails again keeps it blocked (LON-F18)', async () => {
    const id = await ctx.inCredit(nid(700, '90', '39'));
    const credit = await ctx.as('credit.01');
    const view = (await credit.get(`/applications/${id}/credit`)).body.data;
    expect(view).toMatchObject({ score: null, scoreError: true, canSendToApproval: false });
    expect(view.blockers.join(' ')).toContain('Score not received');
    expect((await credit.post(`/applications/${id}/credit/send-to-approval`)).status).toBe(422);
    await credit.post(`/applications/${id}/credit/score/retry`);
    expect((await credit.get(`/applications/${id}/credit`)).body.data.scoreError).toBe(true);
  });

  it('IT-LON-061 a transient scoring Error is cleared by one retry; a received score cannot be requested again (LON-F18)', async () => {
    const id = await ctx.inCredit(nid(700, '70', '40'));
    const credit = await ctx.as('credit.01');
    expect((await credit.get(`/applications/${id}/credit`)).body.data.scoreError).toBe(true);
    const retry = await credit.post(`/applications/${id}/credit/score/retry`);
    expect(retry.status).toBe(200);
    expect(retry.body.data).toMatchObject({ score: 700, scoreError: false, canSendToApproval: true });
    expect((await credit.post(`/applications/${id}/credit/score/retry`)).status).toBe(409);
  });

  it('IT-LON-062 credit actions are refused outside the credit stage and for other roles (LON-F17)', async () => {
    const id = await ctx.inDataCheck(nid(700, '81', '41'));
    expect((await (await ctx.as('credit.01')).post(`/applications/${id}/credit/limit`).send({ limit: 1, reason: 'x' })).status).toBe(409);
    const inCredit = await ctx.inCredit(nid(700, '00', '42'));
    expect((await (await ctx.as('verif.01')).post(`/applications/${inCredit}/credit/limit`).send({ limit: 27_000_000, reason: 'x' })).status).toBe(403);
  });
});

describe('Approval tiering and decision (API-34, API-36)', () => {
  it('IT-LON-063 the tier follows the structure amount: 25M tier 1, 25.000001M tier 2, above 75M tier 3 (LON-F19)', async () => {
    const t1 = await ctx.inApproval(nid(700, '00', '43'), { requestedAmount: 25_000_000 });
    const t2 = await ctx.inApproval(nid(700, '00', '44'), { requestedAmount: 25_000_001 });
    const t3 = await ctx.inApproval(nid(700, '00', '45'), { requestedAmount: 80_000_000, monthlyIncome: 40_000_000, tenorMonths: 36 });
    const credit = await ctx.as('credit.01');
    expect((await credit.get(`/applications/${t1}`)).body.data.tier).toBe(1);
    expect((await credit.get(`/applications/${t2}`)).body.data.tier).toBe(2);
    expect((await credit.get(`/applications/${t3}`)).body.data.tier).toBe(3);
  });

  it('IT-LON-064 an Approver of a lower tier is refused (403) and one of the right tier approves (LON-F19, LON-F20)', async () => {
    const id = await ctx.inApproval(nid(700, '00', '46'));
    const low = await (await ctx.as('approver.t1')).post(`/applications/${id}/approval/decision`).send({ decision: 'APPROVE', note: '' });
    expect(low.status).toBe(403);
    expect(low.body.error.message).toContain('tier 2');
    const ok = await (await ctx.as('approver.t2')).post(`/applications/${id}/approval/decision`).send({ decision: 'APPROVE', note: '' });
    expect(ok.status).toBe(200);
    expect(await ctx.statusOf(id)).toBe('SKK_REVIEW');
  });

  it('IT-LON-065 a higher-tier Approver may decide a lower-tier application (LON-F20)', async () => {
    const id = await ctx.inApproval(nid(700, '00', '47'), { requestedAmount: 20_000_000 });
    expect((await (await ctx.as('approver.t3')).post(`/applications/${id}/approval/decision`).send({ decision: 'APPROVE', note: '' })).status).toBe(200);
  });

  it('IT-LON-066 Reject and Return need a note; Reject ends in REJECTED and Return goes back to credit (LON-F20)', async () => {
    const a = await ctx.inApproval(nid(700, '00', '48'), { requestedAmount: 20_000_000 });
    const b = await ctx.inApproval(nid(700, '00', '49'), { requestedAmount: 20_000_000 });
    const t1 = await ctx.as('approver.t1');
    expect((await t1.post(`/applications/${a}/approval/decision`).send({ decision: 'REJECT', note: '' })).status).toBe(400);
    expect((await t1.post(`/applications/${a}/approval/decision`).send({ decision: 'REJECT', note: 'Risk too high' })).status).toBe(200);
    expect(await ctx.statusOf(a)).toBe('REJECTED');
    expect((await t1.post(`/applications/${b}/approval/decision`).send({ decision: 'RETURN', note: '' })).status).toBe(400);
    expect((await t1.post(`/applications/${b}/approval/decision`).send({ decision: 'RETURN', note: 'Check income again' })).status).toBe(200);
    expect(await ctx.statusOf(b)).toBe('CREDIT');
  });

  it('IT-LON-067 an approval decision is refused outside the approval stage and for other roles (LON-F20)', async () => {
    const id = await ctx.inCredit(nid(700, '00', '50'));
    expect((await (await ctx.as('approver.t1')).post(`/applications/${id}/approval/decision`).send({ decision: 'APPROVE', note: '' })).status).toBe(409);
    const inApproval = await ctx.inApproval(nid(700, '00', '51'));
    expect((await (await ctx.as('credit.01')).post(`/applications/${inApproval}/approval/decision`).send({ decision: 'APPROVE', note: '' })).status).toBe(403);
  });

  it('IT-LON-068 sending the same application to approval twice is refused (LON-F19)', async () => {
    const id = await ctx.inApproval(nid(700, '00', '52'));
    expect((await (await ctx.as('credit.01')).post(`/applications/${id}/credit/send-to-approval`)).status).toBe(409);
  });
});

describe('Recontest (API-46, API-47)', () => {
  async function rejectedFromCredit(mid: string): Promise<number> {
    const id = await ctx.inCredit(nid(700, '00', mid), { monthlyIncome: 2_000_000, monthlyObligations: 0, requestedAmount: 5_000_000, tenorMonths: 12 });
    await (await ctx.as('credit.01')).post(`/applications/${id}/credit/reject`).send({ reason: 'TOB failed' });
    return id;
  }

  it('IT-LON-069 a rejected application can start a recontest with a reason; a second start is 409 (LON-F29)', async () => {
    const id = await rejectedFromCredit('53');
    const supv = await ctx.as('supv.001');
    expect((await supv.post(`/applications/${id}/recontest`).send({ reason: '' })).status).toBe(400);
    expect((await supv.post(`/applications/${id}/recontest`).send({ reason: 'Applicant brought a new income letter' })).status).toBe(200);
    expect(await ctx.statusOf(id)).toBe('RECONTEST');
    expect((await supv.post(`/applications/${id}/recontest`).send({ reason: 'again' })).status).toBe(409);
  });

  it('IT-LON-070 a recontest cannot start from a status other than Rejected and not by a Sales Officer (LON-F29)', async () => {
    const id = await ctx.inCredit(nid(700, '00', '54'));
    expect((await (await ctx.as('supv.001')).post(`/applications/${id}/recontest`).send({ reason: 'x' })).status).toBe(409);
    const rej = await rejectedFromCredit('55');
    expect((await (await ctx.as('sales.01')).post(`/applications/${rej}/recontest`).send({ reason: 'x' })).status).toBe(403);
  });

  it('IT-LON-071 the recontest window follows RECONTEST_DAYS: day 30 is allowed and day 31 is refused (LON-F29)', async () => {
    const ok = await rejectedFromCredit('56');
    const late = await rejectedFromCredit('57');
    ctx.clock.advanceDays(30);
    const supv = await ctx.as('supv.001');
    expect((await supv.post(`/applications/${ok}/recontest`).send({ reason: 'On the last day' })).status).toBe(200);
    ctx.clock.advanceHours(1);
    const refused = await supv.post(`/applications/${late}/recontest`).send({ reason: 'Too late' });
    expect(refused.status).toBe(422);
    expect(refused.body.error.message).toContain('30 days');
  });

  it('IT-LON-072 ACCEPT restores the application to the stage it was rejected from; only an Approver decides (LON-F29)', async () => {
    const id = await rejectedFromCredit('58');
    await (await ctx.as('supv.001')).post(`/applications/${id}/recontest`).send({ reason: 'New letter' });
    expect((await (await ctx.as('credit.01')).post(`/applications/${id}/recontest/decision`).send({ outcome: 'ACCEPT', note: 'ok' })).status).toBe(403);
    const t1 = await ctx.as('approver.t1');
    expect((await t1.post(`/applications/${id}/recontest/decision`).send({ outcome: 'ACCEPT', note: '' })).status).toBe(400);
    const ok = await t1.post(`/applications/${id}/recontest/decision`).send({ outcome: 'ACCEPT', note: 'Documents are now complete' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe('CREDIT');
    expect((await t1.post(`/applications/${id}/recontest/decision`).send({ outcome: 'ACCEPT', note: 'again' })).status).toBe(409);
  });

  it('IT-LON-073 DECLINE keeps the application rejected and cannot be recontested again (LON-F29)', async () => {
    const id = await rejectedFromCredit('59');
    await (await ctx.as('supv.001')).post(`/applications/${id}/recontest`).send({ reason: 'New letter' });
    const res = await (await ctx.as('approver.t1')).post(`/applications/${id}/recontest/decision`).send({ outcome: 'DECLINE', note: 'No change' });
    expect(res.body.data.status).toBe('REJECTED');
    expect((await (await ctx.as('supv.001')).post(`/applications/${id}/recontest`).send({ reason: 'again' })).status).toBe(409);
  });

  it('IT-LON-074 a recontest accepted back into data checking clears the old results and runs the nine checks again (LON-F29, ASM-056)', async () => {
    const id = await ctx.inDataCheck(nid(700, '81', '60'));
    await (await ctx.as('credit.01')).post(`/applications/${id}/checks/DHN/decision`).send({ decision: 'REJECT', reason: 'Blacklist' });
    await (await ctx.as('supv.001')).post(`/applications/${id}/recontest`).send({ reason: 'Listed in error' });
    const res = await (await ctx.as('approver.t1')).post(`/applications/${id}/recontest/decision`).send({ outcome: 'ACCEPT', note: 'Removed from the list' });
    expect(res.body.data.status).toBe('DATA_CHECK');
    const view = (await (await ctx.as('credit.01')).get(`/applications/${id}/checks`)).body.data;
    expect(view.checks).toHaveLength(9);
    expect(view.checks.find((c: { checkType: string }) => c.checkType === 'DHN')).toMatchObject({ result: 'HIT', hitDecision: null });
  });

  it('IT-LON-075 an Approver recorded as the analyst of the application cannot decide its recontest (LON-F29, BRL-62)', async () => {
    const id = await rejectedFromCredit('61');
    await (await ctx.as('supv.001')).post(`/applications/${id}/recontest`).send({ reason: 'New letter' });
    const approver = await ctx.as('approver.t1');
    const userRow = ctx.db.prepare('SELECT id FROM users WHERE user_id = ?').get('approver.t1') as { id: number };
    const changed = ctx.db.prepare('UPDATE credit_assessments SET analyst_id = ? WHERE application_id = ?').run(userRow.id, id);
    expect(Number(changed.changes)).toBe(1);
    const res = await approver.post(`/applications/${id}/recontest/decision`).send({ outcome: 'ACCEPT', note: 'ok' });
    expect(res.status).toBe(403);
    expect(res.body.error.message).toContain('analysed');
    expect(await ctx.statusOf(id)).toBe('RECONTEST');
  });
});
