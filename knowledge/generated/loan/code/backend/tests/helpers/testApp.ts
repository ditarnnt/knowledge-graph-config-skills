/**
 * Implements: TC-26, LON-NF09, ASM-045
 * Integration-test harness: a fresh in-memory database (migrated + synthetic reference data), a temp upload
 * directory, a controllable clock, deterministic generators, helpers to sign in as each demo user and helpers that
 * drive an application through the real HTTP API to any stage. The mock national-ID tails (ASM-045) choose outcomes.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createAppWithContainer } from '../../src/app';
import { createLogger } from '../../src/common/logger';
import type { Generators } from '../../src/common/types';
import { loadConfig } from '../../src/config/env';
import { openDatabase } from '../../src/db/connection';
import { runMigrations } from '../../src/db/migrate';
import { loadSeedData, seedDatabase } from '../../src/db/seed';

/** Shared demo password of the synthetic seed users (documented in README). */
export const DEMO_PASSWORD = 'Demo#Loan2026';
export const API = '/api/v1';
export const PDF = Buffer.from('%PDF-1.4 synthetic test document');

export interface TestContextOptions {
  /** Also load the demo applications and leads from seed-data.json (default: reference data only). */
  withDemoData?: boolean;
  env?: Record<string, string>;
  start?: Date;
}

export interface ApplicantOverrides {
  [key: string]: unknown;
}

/** Builds a 16-digit national ID: 9-digit prefix + 3-digit score + 2-digit tail (ASM-045). */
export function nid(score: number, tail: string, mid = '10'): string {
  return `317101010${mid}${String(score).padStart(3, '0')}${tail}`.slice(0, 16).padEnd(16, '0');
}

export async function createTestContext(options: TestContextOptions = {}) {
  const uploadDir = mkdtempSync(path.join(tmpdir(), 'loan-test-'));
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DB_FILE: ':memory:',
    JWT_SECRET: 'integration-test-secret-0123456789',
    UPLOAD_DIR: uploadDir,
    SCHEDULER_ENABLED: 'false',
    ...options.env,
  });
  const logger = createLogger('silent');
  const db = openDatabase(':memory:');
  runMigrations(db);

  let current = options.start ?? new Date('2026-03-10T03:00:00.000Z'); // Tuesday 10:00 local (UTC+7)
  const clock = {
    now: () => current,
    advanceHours: (hours: number) => {
      current = new Date(current.getTime() + hours * 3_600_000);
    },
    advanceDays: (days: number) => {
      current = new Date(current.getTime() + days * 86_400_000);
    },
  };

  let counter = 0;
  const generators: Generators = {
    token: () => (++counter).toString(16).padStart(64, '0'),
    uuid: () => `file-${++counter}`,
  };

  const seed = loadSeedData();
  await seedDatabase(
    db,
    config,
    logger,
    options.withDemoData ? seed : { ...seed, applications: [], leadUploads: [] },
    current,
  );
  const { app, container } = createAppWithContainer({ config, db, logger, now: clock.now, generators });
  container.services.parameters.ensureDefaults();

  const tokens = new Map<string, string>();
  async function tokenFor(userId: string): Promise<string> {
    const cached = tokens.get(userId);
    if (cached) return cached;
    const res = await request(app).post(`${API}/auth/login`).send({ userId, password: DEMO_PASSWORD });
    if (res.status !== 200) throw new Error(`login failed for ${userId}: ${res.status}`);
    tokens.set(userId, res.body.data.token);
    return res.body.data.token as string;
  }

  /** supertest helpers pre-authenticated as a demo user (e.g. 'sales.01'). */
  async function as(userId: string) {
    const auth = `Bearer ${await tokenFor(userId)}`;
    return {
      get: (url: string) => request(app).get(`${API}${url}`).set('Authorization', auth),
      post: (url: string) => request(app).post(`${API}${url}`).set('Authorization', auth),
      put: (url: string) => request(app).put(`${API}${url}`).set('Authorization', auth),
      patch: (url: string) => request(app).patch(`${API}${url}`).set('Authorization', auth),
      upload: (url: string, file: Buffer, fileName: string, mime: string, fields: Record<string, string> = {}) => {
        let req = request(app).post(`${API}${url}`).set('Authorization', auth);
        for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
        return req.attach('file', file, { filename: fileName, contentType: mime });
      },
    };
  }

  const anon = {
    get: (url: string) => request(app).get(`${API}${url}`),
    post: (url: string) => request(app).post(`${API}${url}`),
  };

  function validApplicant(nationalId: string, overrides: ApplicantOverrides = {}): Record<string, unknown> {
    return {
      fullName: 'Budi Santoso Test',
      nationalId,
      dateOfBirth: '1990-01-01',
      mobilePhone: '081200000000',
      email: 'budi.test@example.com',
      residentialAddress: 'Jl. Contoh No. 1, Jakarta Selatan',
      npwp: '123456789012345',
      employerName: 'PT Contoh Sejahtera',
      position: 'Staff',
      employmentStartDate: '2018-01-01',
      monthlyIncome: 15_000_000,
      monthlyObligations: 1_000_000,
      requestedAmount: 30_000_000,
      tenorMonths: 24,
      purpose: 'EDUCATION',
      ...overrides,
    };
  }

  const DOC_TYPES = ['KTP', 'NPWP', 'EMPLOYMENT_LETTER', 'PAYSLIP', 'BANK_STATEMENT'];

  /** Creates a DRAFT application with valid data and all five documents. */
  async function draft(nationalId: string, overrides: ApplicantOverrides = {}, owner = 'sales.01'): Promise<number> {
    const sales = await as(owner);
    const created = await sales.post('/applications');
    if (created.status !== 201) throw new Error(`create failed ${created.status}`);
    const id = created.body.data.id as number;
    const upd = await sales.put(`/applications/${id}`).send(validApplicant(nationalId, overrides));
    if (upd.status !== 200) throw new Error(`update failed ${upd.status} ${JSON.stringify(upd.body)}`);
    for (const docType of DOC_TYPES) {
      const r = await sales.upload(`/applications/${id}/documents`, PDF, `${docType.toLowerCase()}.pdf`, 'application/pdf', { docType });
      if (r.status !== 201) throw new Error(`upload ${docType} failed ${r.status} ${JSON.stringify(r.body)}`);
    }
    return id;
  }

  async function submitted(nationalId: string, overrides: ApplicantOverrides = {}, owner = 'sales.01'): Promise<number> {
    const id = await draft(nationalId, overrides, owner);
    const sales = await as(owner);
    const r = await sales.post(`/applications/${id}/submit`);
    if (r.status !== 200) throw new Error(`submit failed ${r.status} ${JSON.stringify(r.body)}`);
    return id;
  }

  /** Forwards a submitted application: the nine mock checks run immediately. */
  async function inDataCheck(nationalId: string, overrides: ApplicantOverrides = {}): Promise<number> {
    const id = await submitted(nationalId, overrides);
    const supv = await as('supv.001');
    const r = await supv.post(`/applications/${id}/review`).send({ decision: 'FORWARD' });
    if (r.status !== 200) throw new Error(`forward failed ${r.status} ${JSON.stringify(r.body)}`);
    return id;
  }

  async function statusOf(id: number): Promise<string> {
    const credit = await as('credit.01');
    const r = await credit.get(`/applications/${id}`);
    return r.body.data.status as string;
  }

  /** Records every required verification as PASSED (application must be in VERIFICATION). */
  async function passVerification(id: number): Promise<void> {
    const verif = await as('verif.01');
    const view = await verif.get(`/applications/${id}/verification`);
    for (const item of view.body.data.items as Array<{ verificationType: string }>) {
      const r = await verif.put(`/applications/${id}/verification/${item.verificationType}`).send({ result: 'PASSED', note: '' });
      if (r.status !== 200) throw new Error(`verification ${item.verificationType} failed ${r.status} ${JSON.stringify(r.body)}`);
    }
  }

  async function inCredit(nationalId: string, overrides: ApplicantOverrides = {}): Promise<number> {
    const id = await inDataCheck(nationalId, overrides);
    await passVerification(id);
    return id;
  }

  async function inApproval(nationalId: string, overrides: ApplicantOverrides = {}): Promise<number> {
    const id = await inCredit(nationalId, overrides);
    const credit = await as('credit.01');
    const r = await credit.post(`/applications/${id}/credit/send-to-approval`);
    if (r.status !== 200) throw new Error(`send-to-approval failed ${r.status} ${JSON.stringify(r.body)}`);
    return id;
  }

  async function reviewLetter(id: number, type: 'SKK' | 'PK', officer = 'letter.off1', leader = 'letter.tl01'): Promise<void> {
    for (const user of [officer, leader]) {
      const client = await as(user);
      const list = await client.get(`/applications/${id}/letters`);
      const letter = (list.body.data as Array<{ id: number; letterType: string; status: string }>).find(
        (l) => l.letterType === type && l.status === 'IN_REVIEW',
      );
      if (!letter) throw new Error(`no ${type} in review for ${user}`);
      const r = await client.post(`/letters/${letter.id}/review`).send({ decision: 'APPROVE', remarks: '' });
      if (r.status !== 200) throw new Error(`review ${type} by ${user} failed ${r.status} ${JSON.stringify(r.body)}`);
    }
  }

  async function offerToken(id: number): Promise<string> {
    const credit = await as('credit.01');
    const r = await credit.get(`/applications/${id}/notifications`);
    const text = (r.body.data as Array<{ text: string }>).map((n) => n.text).join('\n');
    const m = /\/offer\/([0-9a-f]{64})/.exec(text);
    if (!m) throw new Error('no offer link in notifications');
    return m[1];
  }

  /** Approves at the correct tier and completes the SKK review: status OFFER_SENT. */
  async function inOffer(nationalId: string, overrides: ApplicantOverrides = {}): Promise<number> {
    const id = await inApproval(nationalId, overrides);
    const credit = await as('credit.01');
    const app = await credit.get(`/applications/${id}`);
    const tier = (app.body.data.tier as number) ?? 1;
    const approver = await as(`approver.t${tier}`);
    const r = await approver.post(`/applications/${id}/approval/decision`).send({ decision: 'APPROVE', note: '' });
    if (r.status !== 200) throw new Error(`approve failed ${r.status} ${JSON.stringify(r.body)}`);
    await reviewLetter(id, 'SKK');
    return id;
  }

  /** Applicant accepts and the PK review completes: status PRE_DISB. */
  async function inPreDisbursement(nationalId: string, overrides: ApplicantOverrides = {}): Promise<number> {
    const id = await inOffer(nationalId, overrides);
    const token = await offerToken(id);
    const r = await anon.post(`/offers/${token}/answer`).send({ answer: 'ACCEPT' });
    if (r.status !== 200) throw new Error(`accept failed ${r.status} ${JSON.stringify(r.body)}`);
    await reviewLetter(id, 'PK');
    return id;
  }

  async function tickAllCop(id: number): Promise<void> {
    const disb = await as('disb.0001');
    const view = await disb.get(`/applications/${id}/disbursement`);
    for (const item of view.body.data.copItems as Array<{ itemId: number }>) {
      await disb.put(`/applications/${id}/disbursement/cop/${item.itemId}`);
    }
  }

  function cleanup(): void {
    db.close();
    rmSync(uploadDir, { recursive: true, force: true });
  }

  return {
    app, db, config, container, clock, uploadDir, as, anon, tokenFor, cleanup,
    validApplicant, draft, submitted, inDataCheck, inCredit, inApproval, inOffer, inPreDisbursement,
    passVerification, reviewLetter, offerToken, tickAllCop, statusOf,
  };
}

export type TestContext = Awaited<ReturnType<typeof createTestContext>>;
