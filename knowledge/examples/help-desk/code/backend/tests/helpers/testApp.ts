/**
 * Integration-test harness: a fresh in-memory database (migrated + synthetic reference data),
 * a temp upload directory, a controllable clock and helpers to log in as each demo user.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createAppWithContainer } from '../../src/app';
import { createLogger } from '../../src/common/logger';
import { loadConfig } from '../../src/config/env';
import { openDatabase } from '../../src/db/connection';
import { runMigrations } from '../../src/db/migrate';
import { loadSeedData, seedDatabase } from '../../src/db/seed';

/** Shared demo password of the synthetic seed users (documented in README). */
export const DEMO_PASSWORD = 'Passw0rd!';

export const USERS = {
  requester: 'alice.requester@example.com',
  requester2: 'rina.requester@example.com',
  agent: 'andi.agent@example.com',
  agent2: 'ayu.agent@example.com',
  supervisor: 'sari.supervisor@example.com',
  admin: 'adam.admin@example.com',
} as const;
export type DemoUser = keyof typeof USERS;

export interface TestContextOptions {
  /** Also load the demo tickets from seed-data.json (default: reference data only). */
  withDemoTickets?: boolean;
  env?: Record<string, string>;
  start?: Date;
}

export async function createTestContext(options: TestContextOptions = {}) {
  const uploadDir = mkdtempSync(path.join(tmpdir(), 'helpdesk-test-'));
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DB_FILE: ':memory:',
    JWT_SECRET: 'integration-test-secret-0123456789',
    UPLOAD_DIR: uploadDir,
    MAX_UPLOAD_MB: '1',
    ALLOWED_UPLOAD_TYPES: 'pdf,png,jpg,jpeg',
    ...options.env,
  });
  const logger = createLogger('silent');
  const db = openDatabase(':memory:');
  runMigrations(db);

  let current = options.start ?? new Date('2026-01-15T09:00:00.000Z');
  const clock = {
    now: () => current,
    advanceHours: (hours: number) => {
      current = new Date(current.getTime() + hours * 3_600_000);
    },
  };

  const seed = loadSeedData();
  await seedDatabase(db, config, logger, options.withDemoTickets ? seed : { ...seed, tickets: [] }, current);
  const { app, container } = createAppWithContainer({ config, db, logger, now: clock.now });

  const tokens = new Map<DemoUser, string>();
  async function tokenFor(user: DemoUser): Promise<string> {
    const cached = tokens.get(user);
    if (cached) return cached;
    const res = await request(app).post('/api/v1/auth/login').send({ email: USERS[user], password: DEMO_PASSWORD });
    if (res.status !== 200) throw new Error(`login failed for ${user}: ${res.status}`);
    tokens.set(user, res.body.data.token);
    return res.body.data.token as string;
  }

  /** supertest agent pre-authenticated as a demo user. */
  async function as(user: DemoUser) {
    const auth = `Bearer ${await tokenFor(user)}`;
    return {
      get: (url: string) => request(app).get(url).set('Authorization', auth),
      post: (url: string) => request(app).post(url).set('Authorization', auth),
      put: (url: string) => request(app).put(url).set('Authorization', auth),
      patch: (url: string) => request(app).patch(url).set('Authorization', auth),
      delete: (url: string) => request(app).delete(url).set('Authorization', auth),
    };
  }

  function userId(user: DemoUser): number {
    return container.repositories.users.findCredentialsByEmail(USERS[user])!.id;
  }

  function categoryId(code: string): number {
    return container.repositories.categories.findByCode(code)!.id;
  }

  /** Creates a ticket as a requester through the API and returns its body. */
  async function createTicket(overrides: Record<string, unknown> = {}, user: DemoUser = 'requester') {
    const client = await as(user);
    const res = await client.post('/api/v1/tickets').send({
      title: 'Monitor flickers constantly',
      description: 'The external monitor flickers every few seconds when connected via the dock.',
      categoryId: categoryId('HARDWARE'),
      ...overrides,
    });
    if (res.status !== 201) throw new Error(`createTicket failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body.data as { id: number; status: string; ticketNo: string; assigneeId: number | null; [k: string]: unknown };
  }

  function cleanup(): void {
    db.close();
    rmSync(uploadDir, { recursive: true, force: true });
  }

  return { app, db, config, container, clock, uploadDir, as, tokenFor, userId, categoryId, createTicket, cleanup };
}

export type TestContext = Awaited<ReturnType<typeof createTestContext>>;
