import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, nid, type TestContext } from '../helpers/testApp';

interface LetterJson {
  id: number; letterType: string; version: number; status: string; nextStep: string | null;
  reviews: Array<{ step: string; decision: string; remarks: string | null }>;
}

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(() => ctx.cleanup());

async function approve(id: number): Promise<void> {
  const app = await (await ctx.as('credit.01')).get(`/applications/${id}`);
  const approver = await ctx.as(`approver.t${app.body.data.tier ?? 1}`);
  const r = await approver.post(`/applications/${id}/approval/decision`).send({ decision: 'APPROVE', note: '' });
  if (r.status !== 200) throw new Error(`approve failed ${r.status}`);
}

async function letters(id: number, user = 'letter.off1'): Promise<LetterJson[]> {
  return (await (await ctx.as(user)).get(`/applications/${id}/letters`)).body.data as LetterJson[];
}

async function inReview(id: number, type: string): Promise<LetterJson> {
  const found = (await letters(id)).find((l) => l.letterType === type && l.status === 'IN_REVIEW');
  if (!found) throw new Error(`no ${type} in review`);
  return found;
}

describe('Letters (API-37, API-38)', () => {
  it('IT-LON-076 approval generates the SKK in review and the next step is the Letter Officer (LON-F21)', async () => {
    const id = await ctx.inApproval(nid(700, '00', '10'));
    await approve(id);
    expect(await ctx.statusOf(id)).toBe('SKK_REVIEW');
    const skk = await inReview(id, 'SKK');
    expect(skk).toMatchObject({ version: 1, nextStep: 'OFFICER', reviews: [] });
  });

  it('IT-LON-077 the Team Leader cannot review before the Officer and the Officer cannot review twice (LON-F21, BRL-48)', async () => {
    const id = await ctx.inApproval(nid(700, '00', '11'));
    await approve(id);
    const skk = await inReview(id, 'SKK');
    const tl = await ctx.as('letter.tl01');
    expect((await tl.post(`/letters/${skk.id}/review`).send({ decision: 'APPROVE', remarks: '' })).status).toBe(409);
    const off = await ctx.as('letter.off1');
    expect((await off.post(`/letters/${skk.id}/review`).send({ decision: 'APPROVE', remarks: '' })).status).toBe(200);
    expect((await inReview(id, 'SKK')).nextStep).toBe('TEAM_LEADER');
    expect((await off.post(`/letters/${skk.id}/review`).send({ decision: 'APPROVE', remarks: '' })).status).toBe(409);
    expect(await ctx.statusOf(id)).toBe('SKK_REVIEW');
  });

  it('IT-LON-078 Return needs remarks, supersedes the letter and restarts the review at the Officer with version 2 (LON-F21, BRL-49)', async () => {
    const id = await ctx.inApproval(nid(700, '00', '12'));
    await approve(id);
    const skk = await inReview(id, 'SKK');
    const off = await ctx.as('letter.off1');
    expect((await off.post(`/letters/${skk.id}/review`).send({ decision: 'RETURN', remarks: '  ' })).status).toBe(400);
    expect((await off.post(`/letters/${skk.id}/review`).send({ decision: 'RETURN', remarks: 'Amount wording is wrong' })).status).toBe(200);
    const all = (await letters(id)).filter((l) => l.letterType === 'SKK');
    expect(all.map((l) => [l.version, l.status])).toEqual(expect.arrayContaining([[1, 'SUPERSEDED'], [2, 'IN_REVIEW']]));
    expect(all.find((l) => l.version === 2)).toMatchObject({ nextStep: 'OFFICER', reviews: [] });
    expect(all.find((l) => l.version === 1)?.reviews[0]).toMatchObject({ step: 'OFFICER', decision: 'RETURN', remarks: 'Amount wording is wrong' });
  });

  it('IT-LON-079 the Team Leader can return after the Officer approved, which restarts at the Officer (LON-F21, BRL-49)', async () => {
    const id = await ctx.inApproval(nid(700, '00', '13'));
    await approve(id);
    const skk = await inReview(id, 'SKK');
    await (await ctx.as('letter.off1')).post(`/letters/${skk.id}/review`).send({ decision: 'APPROVE', remarks: '' });
    const res = await (await ctx.as('letter.tl01')).post(`/letters/${skk.id}/review`).send({ decision: 'RETURN', remarks: 'Check the tenor' });
    expect(res.status).toBe(200);
    expect(await inReview(id, 'SKK')).toMatchObject({ version: 2, nextStep: 'OFFICER' });
  });

  it('IT-LON-080 both approvals complete the SKK, move the application to OFFER_SENT and issue the offer notification (LON-F21, LON-F22)', async () => {
    const id = await ctx.inOffer(nid(700, '00', '14'));
    expect(await ctx.statusOf(id)).toBe('OFFER_SENT');
    const notes = (await (await ctx.as('credit.01')).get(`/applications/${id}/notifications`)).body.data as Array<{ event: string; text: string }>;
    expect(notes.filter((n) => n.event === 'OFFER_ISSUED')).toHaveLength(1);
    const skk = (await letters(id)).find((l) => l.letterType === 'SKK');
    expect(skk?.status).toBe('APPROVED');
    expect(skk?.reviews.map((r) => r.step)).toEqual(['OFFICER', 'TEAM_LEADER']);
  });

  it('IT-LON-081 the Team Leader must be a different user from the Officer who approved (LON-F21, BRL-50)', async () => {
    const id = await ctx.inApproval(nid(700, '00', '15'));
    await approve(id);
    const skk = await inReview(id, 'SKK');
    await (await ctx.as('letter.off1')).post(`/letters/${skk.id}/review`).send({ decision: 'APPROVE', remarks: '' });
    const tl = await ctx.as('letter.tl01');
    const tlRow = ctx.db.prepare('SELECT id FROM users WHERE user_id = ?').get('letter.tl01') as { id: number };
    const changed = ctx.db.prepare("UPDATE letter_reviews SET reviewer_id = ? WHERE letter_id = ? AND step = 'OFFICER'").run(tlRow.id, skk.id);
    expect(Number(changed.changes)).toBe(1);
    const res = await tl.post(`/letters/${skk.id}/review`).send({ decision: 'APPROVE', remarks: '' });
    expect(res.status).toBe(403);
    expect(res.body.error.message).toContain('different user');
    expect(await ctx.statusOf(id)).toBe('SKK_REVIEW');
  });

  it('IT-LON-082 roles outside the letter review cannot review and a missing letter is 404 (LON-F21, SEC-04)', async () => {
    const id = await ctx.inApproval(nid(700, '00', '16'));
    await approve(id);
    const skk = await inReview(id, 'SKK');
    expect((await (await ctx.as('credit.01')).post(`/letters/${skk.id}/review`).send({ decision: 'APPROVE', remarks: '' })).status).toBe(403);
    expect((await (await ctx.as('sales.01')).post(`/letters/${skk.id}/review`).send({ decision: 'APPROVE', remarks: '' })).status).toBe(403);
    expect((await (await ctx.as('letter.off1')).post('/letters/999999/review').send({ decision: 'APPROVE', remarks: '' })).status).toBe(404);
  });

  it('IT-LON-083 accepting the offer creates the PK in review and a generated insurance letter that cannot be reviewed (LON-F23, LON-F24)', async () => {
    const id = await ctx.inOffer(nid(700, '00', '17'));
    const token = await ctx.offerToken(id);
    expect((await ctx.anon.post(`/offers/${token}/answer`).send({ answer: 'ACCEPT' })).status).toBe(200);
    expect(await ctx.statusOf(id)).toBe('PK_REVIEW');
    const list = await letters(id);
    const insurance = list.find((l) => l.letterType === 'INSURANCE');
    expect(insurance).toMatchObject({ status: 'GENERATED', version: 1, nextStep: null });
    expect(list.find((l) => l.letterType === 'PK')).toMatchObject({ status: 'IN_REVIEW', nextStep: 'OFFICER' });
    const res = await (await ctx.as('letter.off1')).post(`/letters/${insurance?.id}/review`).send({ decision: 'APPROVE', remarks: '' });
    expect(res.status).toBe(409);
  });

  it('IT-LON-084 the PK follows the same two-step review and then the application is in pre-disbursement (LON-F23)', async () => {
    const id = await ctx.inPreDisbursement(nid(700, '00', '18'));
    expect(await ctx.statusOf(id)).toBe('PRE_DISB');
    const pk = (await letters(id)).find((l) => l.letterType === 'PK');
    expect(pk).toMatchObject({ status: 'APPROVED' });
    expect(pk?.reviews.map((r) => r.step)).toEqual(['OFFICER', 'TEAM_LEADER']);
  });
});

describe('Offer link (API-39, API-40)', () => {
  it('IT-LON-085 the public summary shows the offer without signing in (LON-F22)', async () => {
    const id = await ctx.inOffer(nid(700, '00', '19'));
    const token = await ctx.offerToken(id);
    const res = await ctx.anon.get(`/offers/${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ amount: 30_000_000, tenorMonths: 24, instalment: 1_412_204, annualRate: 12 });
    expect(res.body.data.applicationNo).toMatch(/^APP-\d{4}-\d{6}$/);
    expect(res.body.data).not.toHaveProperty('nationalId');
  });

  it('IT-LON-086 an unknown or malformed link gives 410 LINK_INVALID with no data (LON-F22, BRL-51)', async () => {
    const unknown = await ctx.anon.get(`/offers/${'a'.repeat(64)}`);
    expect(unknown.status).toBe(410);
    expect(unknown.body.error.code).toBe('LINK_INVALID');
    const malformed = await ctx.anon.get('/offers/abc');
    expect(malformed.status).toBe(410);
    expect(malformed.body.error.message).toBe(unknown.body.error.message);
    expect((await ctx.anon.post('/offers/abc/answer').send({ answer: 'ACCEPT' })).status).toBe(410);
  });

  it('IT-LON-087 DECLINE with a reason sets DECLINED and the link cannot be used again (LON-F22, BRL-51)', async () => {
    const id = await ctx.inOffer(nid(700, '00', '20'));
    const token = await ctx.offerToken(id);
    const res = await ctx.anon.post(`/offers/${token}/answer`).send({ answer: 'DECLINE', reason: 'Found a cheaper loan' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ answer: 'DECLINE', status: 'DECLINED' });
    expect(await ctx.statusOf(id)).toBe('DECLINED');
    expect((await ctx.anon.get(`/offers/${token}`)).status).toBe(410);
    expect((await ctx.anon.post(`/offers/${token}/answer`).send({ answer: 'ACCEPT' })).status).toBe(410);
    expect(await ctx.statusOf(id)).toBe('DECLINED');
  });

  it('IT-LON-088 ACCEPT is final: a repeated acceptance gives 410 and creates no second PK (LON-F22, RF-033)', async () => {
    const id = await ctx.inOffer(nid(700, '00', '21'));
    const token = await ctx.offerToken(id);
    expect((await ctx.anon.post(`/offers/${token}/answer`).send({ answer: 'ACCEPT' })).status).toBe(200);
    expect((await ctx.anon.post(`/offers/${token}/answer`).send({ answer: 'ACCEPT' })).status).toBe(410);
    expect((await letters(id)).filter((l) => l.letterType === 'PK')).toHaveLength(1);
  });

  it('IT-LON-089 an invalid answer value is rejected with 400 and the link stays usable (LON-F22)', async () => {
    const id = await ctx.inOffer(nid(700, '00', '22'));
    const token = await ctx.offerToken(id);
    expect((await ctx.anon.post(`/offers/${token}/answer`).send({ answer: 'MAYBE' })).status).toBe(400);
    expect((await ctx.anon.get(`/offers/${token}`)).status).toBe(200);
  });

  it('IT-LON-090 a link used after its expiry date gives 410 even before the daily job runs (LON-F22, BRL-53)', async () => {
    const id = await ctx.inOffer(nid(700, '00', '23'));
    const token = await ctx.offerToken(id);
    ctx.clock.advanceDays(8);
    expect((await ctx.anon.get(`/offers/${token}`)).status).toBe(410);
    expect((await ctx.anon.post(`/offers/${token}/answer`).send({ answer: 'ACCEPT' })).status).toBe(410);
    expect(await ctx.statusOf(id)).toBe('OFFER_SENT');
  });

  it('IT-LON-091 the daily job moves unanswered expired offers to EXPIRED and leaves answered ones alone (LON-F22, API-64)', async () => {
    const expiring = await ctx.inOffer(nid(700, '00', '24'));
    const answered = await ctx.inOffer(nid(700, '00', '25'));
    const token = await ctx.offerToken(answered);
    await ctx.anon.post(`/offers/${token}/answer`).send({ answer: 'DECLINE', reason: 'No' });
    ctx.clock.advanceDays(8);
    expect((await (await ctx.as('credit.01')).post('/admin/jobs/daily')).status).toBe(403);
    const res = await (await ctx.as('bizadmin')).post('/admin/jobs/daily');
    expect(res.status).toBe(200);
    expect(res.body.data.expiredOffers).toBeGreaterThanOrEqual(1);
    expect(await ctx.statusOf(expiring)).toBe('EXPIRED');
    expect(await ctx.statusOf(answered)).toBe('DECLINED');
    const again = await (await ctx.as('bizadmin')).post('/admin/jobs/daily');
    expect(again.body.data.expiredOffers).toBe(0);
  });

  it('IT-LON-092 the offer link appears only in the OFFER_ISSUED notification and the recipient phone is masked (LON-F27, SEC-11, ASM-047)', async () => {
    const id = await ctx.inOffer(nid(700, '00', '26'));
    const token = await ctx.offerToken(id);
    await ctx.anon.post(`/offers/${token}/answer`).send({ answer: 'ACCEPT' });
    const notes = (await (await ctx.as('credit.01')).get(`/applications/${id}/notifications`)).body.data as Array<{ event: string; text: string; recipient: string }>;
    expect(notes.map((n) => n.event)).toEqual(expect.arrayContaining(['OFFER_ISSUED', 'OFFER_ACCEPTED']));
    for (const n of notes) {
      expect(n.recipient).toBe('********0000');
      if (n.event !== 'OFFER_ISSUED') expect(n.text).not.toContain(token);
    }
    expect(notes.find((n) => n.event === 'OFFER_ISSUED')?.text).toContain(token);
  });
});

describe('Disbursement (API-41..API-44)', () => {
  it('IT-LON-093 before the checklist is ticked three requirements are met and disbursing is refused with 422 (LON-F25, BRL-57)', async () => {
    const id = await ctx.inPreDisbursement(nid(700, '00', '27'));
    const disb = await ctx.as('disb.0001');
    const view = (await disb.get(`/applications/${id}/disbursement`)).body.data;
    expect(view.allMet).toBe(false);
    expect(view.requirements.filter((r: { met: boolean }) => !r.met).map((r: { code: string }) => r.code)).toEqual(['COP_COMPLETE']);
    const res = await disb.post(`/applications/${id}/disbursement`);
    expect(res.status).toBe(422);
    expect(res.body.error.details[0]).toMatchObject({ field: 'COP_COMPLETE' });
    expect(await ctx.statusOf(id)).toBe('PRE_DISB');
  });

  it('IT-LON-094 ticking items is idempotent, records who ticked, and only the Disbursement Officer may tick (LON-F25, SEC-04)', async () => {
    const id = await ctx.inPreDisbursement(nid(700, '00', '28'));
    const disb = await ctx.as('disb.0001');
    const first = (await disb.get(`/applications/${id}/disbursement`)).body.data.copItems[0].itemId as number;
    expect((await (await ctx.as('credit.01')).put(`/applications/${id}/disbursement/cop/${first}`)).status).toBe(403);
    expect((await disb.put(`/applications/${id}/disbursement/cop/${first}`)).status).toBe(200);
    expect((await disb.put(`/applications/${id}/disbursement/cop/${first}`)).status).toBe(200);
    const view = (await disb.get(`/applications/${id}/disbursement`)).body.data;
    expect(view.copItems.filter((i: { ticked: boolean }) => i.ticked)).toHaveLength(1);
    expect(view.copItems[0].tickedBy).toBeTruthy();
    expect((await disb.put(`/applications/${id}/disbursement/cop/999999`)).status).toBe(404);
    const audit = (await (await ctx.as('credit.01')).get(`/applications/${id}/audit`)).body.data as Array<{ action: string }>;
    expect(audit.filter((a) => a.action === 'COP_TICKED')).toHaveLength(1);
  });

  it('IT-LON-095 with all four requirements met the loan is disbursed once: account, CEMTEX record, status and notification (LON-F26, LON-F27)', async () => {
    const id = await ctx.inPreDisbursement(nid(700, '00', '29'));
    await ctx.tickAllCop(id);
    const disb = await ctx.as('disb.0001');
    const res = await disb.post(`/applications/${id}/disbursement`);
    expect(res.status).toBe(201);
    expect(res.body.data.loanAccountNo).toMatch(/^LN26\d{8}$/);
    expect(res.body.data.cemtexRef).toMatch(/^CMX-2026-\d{6}$/);
    expect(res.body.data).toMatchObject({ amount: 30_000_000, tenorMonths: 24 });
    expect(await ctx.statusOf(id)).toBe('DISBURSED');
    const notes = (await disb.get(`/applications/${id}/notifications`)).body.data as Array<{ event: string; text: string; recipient: string }>;
    const sent = notes.find((n) => n.event === 'DISBURSED');
    expect(sent?.text).toContain(res.body.data.loanAccountNo);
    expect(sent?.recipient).toBe('********0000');
    const view = (await disb.get(`/applications/${id}/disbursement`)).body.data;
    expect(view.disbursement.loanAccountNo).toBe(res.body.data.loanAccountNo);
  });

  it('IT-LON-096 a second disbursement of the same application is 409 and keeps the first account (LON-F26, LON-NF12)', async () => {
    const id = await ctx.inPreDisbursement(nid(700, '00', '30'));
    await ctx.tickAllCop(id);
    const disb = await ctx.as('disb.0001');
    const first = await disb.post(`/applications/${id}/disbursement`);
    const second = await disb.post(`/applications/${id}/disbursement`);
    expect(second.status).toBe(409);
    const view = (await disb.get(`/applications/${id}/disbursement`)).body.data;
    expect(view.disbursement.loanAccountNo).toBe(first.body.data.loanAccountNo);
    const count = ctx.db.prepare('SELECT COUNT(*) AS c FROM disbursements WHERE application_id = ?').get(id) as { c: number };
    expect(Number(count.c)).toBe(1);
  });

  it('IT-LON-097 a core banking Error returns 502 and nothing is stored: status, notification, audit and disbursement row unchanged (LON-F26, LON-NF05, LON-NF12, DEC-012)', async () => {
    const id = await ctx.inPreDisbursement(nid(700, '10', '31'));
    await ctx.tickAllCop(id);
    const disb = await ctx.as('disb.0001');
    const res = await disb.post(`/applications/${id}/disbursement`);
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('ADAPTER_ERROR');
    expect(res.body.error.details[0]).toMatchObject({ field: 'CORE_BANKING' });
    expect(await ctx.statusOf(id)).toBe('PRE_DISB');
    const view = (await disb.get(`/applications/${id}/disbursement`)).body.data;
    expect(view.disbursement).toBeNull();
    const notes = (await disb.get(`/applications/${id}/notifications`)).body.data as Array<{ event: string }>;
    expect(notes.some((n) => n.event === 'DISBURSED')).toBe(false);
    const audit = (await disb.get(`/applications/${id}/audit?pageSize=100`)).body.data as Array<{ action: string }>;
    expect(audit.some((a) => a.action === 'DISBURSED')).toBe(false);
  });

  it('IT-LON-098 a CEMTEX Error returns 502 and rolls back, including the loan account number (LON-F26, LON-NF12, DEC-012)', async () => {
    const id = await ctx.inPreDisbursement(nid(700, '20', '32'));
    await ctx.tickAllCop(id);
    const disb = await ctx.as('disb.0001');
    const res = await disb.post(`/applications/${id}/disbursement`);
    expect(res.status).toBe(502);
    expect(res.body.error.details[0]).toMatchObject({ field: 'CEMTEX' });
    expect(await ctx.statusOf(id)).toBe('PRE_DISB');
    const count = ctx.db.prepare('SELECT COUNT(*) AS c FROM disbursements WHERE application_id = ?').get(id) as { c: number };
    expect(Number(count.c)).toBe(0);
  });

  it('IT-LON-099 disbursing from a status other than pre-disbursement is refused and only the Disbursement Officer may disburse (LON-F26)', async () => {
    const id = await ctx.inOffer(nid(700, '00', '33'));
    const disb = await ctx.as('disb.0001');
    expect((await disb.post(`/applications/${id}/disbursement`)).status).toBe(409);
    expect((await (await ctx.as('credit.01')).post(`/applications/${id}/disbursement`)).status).toBe(403);
    expect((await disb.put(`/applications/${id}/disbursement/cop/1`)).status).toBe(409);
  });

  it('IT-LON-100 a COP item turned off in settings no longer counts toward the checklist (LON-F25, LON-F30)', async () => {
    const id = await ctx.inPreDisbursement(nid(700, '00', '34'));
    const admin = await ctx.as('bizadmin');
    const items = (await admin.get('/settings/cop-items')).body.data as Array<{ id: number; isActive: boolean }>;
    const last = items[items.length - 1];
    expect((await admin.patch(`/settings/cop-items/${last.id}`).send({ isActive: false })).status).toBe(200);
    try {
      const disb = await ctx.as('disb.0001');
      const view = (await disb.get(`/applications/${id}/disbursement`)).body.data;
      expect(view.copItems).toHaveLength(items.filter((i) => i.isActive).length - 1);
      expect(view.copItems.some((i: { itemId: number }) => i.itemId === last.id)).toBe(false);
    } finally {
      await admin.patch(`/settings/cop-items/${last.id}`).send({ isActive: true });
    }
  });
});
