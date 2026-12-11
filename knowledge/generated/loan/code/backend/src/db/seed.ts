/**
 * Implements: TC-26, TC-09, LON-NF05, LON-NF09, SEC-14
 * Loads SYNTHETIC demo data from database/seed/seed-data.json.
 *
 * Reference data (21 users, 30 parameters, verification strategy, 5 COP items) is inserted first. Demo
 * applications are created by replaying their history through the REAL services with a controllable clock, so
 * every seeded application has a consistent audit trail and passed the same rules as data entered via the API.
 * All people, ids and numbers are invented; e-mails use example.com; the password is a shared DEMO password.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { AppConfig } from '../config/env';
import type { Logger } from '../common/logger';
import bcrypt from 'bcryptjs';
import { ROLES, type AuthUser } from '../common/types';
import { buildContainer } from '../container';
import type { Database } from './connection';
import { SEED_DIR } from './paths';

const HOUR_MS = 60 * 60 * 1000;
const STAGES = ['DRAFT', 'SUBMITTED', 'DATA_CHECK', 'REJECTED', 'VERIFICATION', 'CREDIT', 'APPROVAL', 'OFFER_SENT', 'PRE_DISB', 'DISBURSED'] as const;
const DEFAULT_DEMO_PASSWORD_HASH = bcrypt.hashSync(process.env.DEMO_PASSWORD || 'Demo#Loan2026', 10);

const seedSchema = z.object({
  demoPasswordHash: z.string().optional(),
  users: z.array(
    z.object({
      userId: z.string().min(6).max(20),
      fullName: z.string().min(3),
      role: z.enum(ROLES),
      approverTier: z.number().int().min(1).max(3).nullable(),
      email: z.string().email().refine((e) => e.endsWith('@example.com'), 'Seed e-mails must use example.com'),
    }),
  ),
  leadUploads: z.array(
    z.object({ by: z.string(), fileName: z.string(), hoursAgo: z.number().positive(), rows: z.array(z.tuple([z.string(), z.string(), z.string(), z.string()])) }),
  ),
  applications: z.array(
    z.object({
      key: z.string(),
      owner: z.string(),
      createdHoursAgo: z.number().positive(),
      upTo: z.enum(STAGES),
      name: z.string(),
      nationalId: z.string().regex(/^\d{16}$/),
      dob: z.string(),
      phone: z.string(),
      email: z.string().email().refine((e) => e.endsWith('@example.com')),
      address: z.string(),
      npwp: z.string(),
      employer: z.string(),
      position: z.string(),
      employmentStart: z.string(),
      income: z.number().int(),
      obligations: z.number().int(),
      amount: z.number().int(),
      tenor: z.number().int(),
      purpose: z.string(),
      rejectReason: z.string().optional(),
    }),
  ),
});
export type SeedData = z.infer<typeof seedSchema>;

export function loadSeedData(file = path.join(SEED_DIR, 'seed-data.json')): SeedData {
  return seedSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
}

export interface SeedSummary {
  users: number;
  applications: number;
  leads: number;
}

const PDF = Buffer.from('%PDF-1.4\n% Synthetic sample document for the Loan POC - not a real document\n%%EOF\n');

export async function seedDatabase(
  db: Database,
  config: AppConfig,
  logger: Logger,
  data: SeedData = loadSeedData(),
  baseNow: Date = new Date(),
): Promise<SeedSummary> {
  let current = baseNow;
  const { repositories, services, adapters, generators } = buildContainer({ config, db, logger, now: () => current });
  const summary: SeedSummary = { users: 0, applications: 0, leads: 0 };
  const nowIso = baseNow.toISOString();

  // 1. Users (bcrypt hash only - the plain demo password appears in README.md only)
  const userPasswordHash = data.demoPasswordHash || DEFAULT_DEMO_PASSWORD_HASH;
  for (const user of data.users) {
    if (!repositories.users.findCredentialsByUserId(user.userId)) {
      repositories.users.insert({ ...user, passwordHash: userPasswordHash }, nowIso);
      summary.users += 1;
    }
  }

  // 2. Parameters, verification strategy and COP items with their defaults
  services.parameters.ensureDefaults();
  services.settings.ensureDefaults();

  const actor = (userId: string): AuthUser => {
    const c = repositories.users.findCredentialsByUserId(userId);
    if (!c) throw new Error(`Seed references unknown user ${userId}`);
    return { id: c.id, userId: c.userId, role: c.role, name: c.fullName, tier: c.approverTier };
  };
  const step = (hours = 1): void => { current = new Date(current.getTime() + hours * HOUR_MS); };

  // 3. Lead files
  if (repositories.applications.count() === 0) {
    for (const up of data.leadUploads) {
      current = new Date(baseNow.getTime() - up.hoursAgo * HOUR_MS);
      const csv = ['full_name,national_id,mobile_phone,employer_name', ...up.rows.map((r) => r.join(','))].join('\n');
      const res = services.leads.upload(up.fileName, Buffer.from(csv), actor(up.by));
      summary.leads += res.loadedRows;
    }

    // 4. Demo applications, oldest first so application numbers follow creation time
    const ordered = [...data.applications].sort((a, b) => b.createdHoursAgo - a.createdHoursAgo);
    for (const a of ordered) {
      current = new Date(baseNow.getTime() - a.createdHoursAgo * HOUR_MS);
      replay(a);
      summary.applications += 1;
    }
  }
  current = baseNow;

  function replay(a: SeedData['applications'][number]): void {
    const sales = actor(a.owner);
    const supervisor = actor('supv.001');
    const credit = actor('credit.01');
    const verifier = actor('verif.01');
    const app = services.applications.create(sales);
    const id = app.id;
    step();
    services.applications.update(id, {
      fullName: a.name, nationalId: a.nationalId, dateOfBirth: a.dob, mobilePhone: a.phone, email: a.email,
      residentialAddress: a.address, ...(a.npwp ? { npwp: a.npwp } : {}), employerName: a.employer, position: a.position,
      employmentStartDate: a.employmentStart, monthlyIncome: a.income, monthlyObligations: a.obligations,
      requestedAmount: a.amount, tenorMonths: a.tenor, purpose: a.purpose,
    }, sales);
    const docTypes = a.upTo === 'DRAFT' ? ['KTP', 'PAYSLIP'] : ['KTP', 'NPWP', 'EMPLOYMENT_LETTER', 'PAYSLIP', 'BANK_STATEMENT'];
    for (const docType of docTypes) {
      const stored = `${generators.uuid()}.pdf`;
      adapters.files.save(stored, PDF);
      services.documents.upload(id, docType, { originalname: `${docType.toLowerCase()}.pdf`, filename: stored, mimetype: 'application/pdf', size: PDF.length }, sales);
    }
    if (a.upTo === 'DRAFT') return;
    step();
    services.applications.submit(id, sales);
    if (a.upTo === 'SUBMITTED') return;
    step();
    services.applications.review(id, { decision: 'FORWARD' }, supervisor);
    if (a.upTo === 'DATA_CHECK') return;
    if (a.upTo === 'REJECTED') {
      step();
      services.checks.decideHit(id, 'DHN', 'REJECT', a.rejectReason ?? 'Rejected after the adverse result', credit);
      return;
    }
    // VERIFICATION
    const items = services.verification.view(id, credit).items;
    // An application that stays in VERIFICATION keeps its last required type open.
    for (const item of a.upTo === 'VERIFICATION' ? items.slice(0, -1) : items) {
      step();
      services.verification.record(id, item.verificationType, 'PASSED', '', verifier);
    }
    if (a.upTo === 'VERIFICATION') return;
    if (a.upTo === 'CREDIT') return;
    step();
    services.credit.sendToApproval(id, credit);
    if (a.upTo === 'APPROVAL') return;
    const tier = services.applications.getVisible(id, credit).tier ?? 1;
    step();
    services.approval.decide(id, 'APPROVE', '', actor(`approver.t${tier}`));
    reviewLetter('SKK', 'letter.off1', 'letter.tl01');
    if (a.upTo === 'OFFER_SENT') return;
    answerOffer(id);
    reviewLetter('PK', 'letter.off1', 'letter.tl01');
    if (a.upTo === 'PRE_DISB') return;
    const disb = actor('disb.0001');
    for (const item of services.disbursement.view(id, disb).copItems) services.disbursement.tick(id, item.itemId, disb);
    step();
    services.disbursement.disburse(id, disb);

    function reviewLetter(type: 'SKK' | 'PK', officer: string, leader: string): void {
      for (const user of [officer, leader]) {
        step();
        const letter = services.letters.list(id, actor(user)).find((l) => l.letterType === type && l.status === 'IN_REVIEW');
        if (!letter) throw new Error(`Seed: no ${type} in review for application ${id}`);
        services.letters.review(letter.id, 'APPROVE', '', actor(user));
      }
    }
  }

  function answerOffer(applicationId: number): void {
    step();
    const note = repositories.notifications.listByApplication(applicationId).find((n) => n.event === 'OFFER_ISSUED');
    const token = note ? /\/offer\/([0-9a-f]{64})/.exec(note.text)?.[1] : undefined;
    if (!token) throw new Error(`Seed: no offer link for application ${applicationId}`);
    services.offers.answer(token, 'ACCEPT', undefined);
  }

  logger.info(summary, 'seed completed');
  return summary;
}

