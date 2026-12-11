/**
 * Loads SYNTHETIC demo data from database/seed/seed-data.json.
 *
 * Reference data (users, categories, parameters) is inserted through repositories.
 * Demo tickets are created by replaying their history through the real services with a
 * controllable clock - so every seeded ticket has a consistent audit trail and passed the
 * same validation and workflow rules as data entered through the API.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { AppConfig } from '../config/env';
import type { Logger } from '../common/logger';
import { PRIORITIES, ROLES, type AuthUser } from '../common/types';
import { buildContainer } from '../container';
import { PARAMETER_DEFINITIONS } from '../modules/parameters/parameters.service';
import type { ParameterKey } from '../modules/parameters/parameters.types';
import { MANUAL_TRANSITION_TARGETS } from '../modules/tickets/tickets.workflow';
import type { Database } from './connection';
import { SEED_DIR } from './paths';

const HOUR_MS = 60 * 60 * 1000;
const DEFAULT_DEMO_PASSWORD_HASH = bcrypt.hashSync(process.env.DEMO_PASSWORD || 'Demo#HelpDesk2026', 10);

const stepSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('assign'), by: z.string().email(), to: z.string().email(), afterHours: z.number().optional() }),
  z.object({
    action: z.literal('transition'),
    by: z.string().email(),
    to: z.enum(MANUAL_TRANSITION_TARGETS),
    remarks: z.string().optional(),
    afterHours: z.number().optional(),
  }),
  z.object({ action: z.literal('comment'), by: z.string().email(), body: z.string().min(1), afterHours: z.number().optional() }),
]);

const seedSchema = z.object({
  demoPasswordHash: z.string().optional(),
  users: z.array(
    z.object({
      email: z.string().email().refine((e) => e.endsWith('@example.com'), 'Seed e-mails must use example.com'),
      fullName: z.string().min(3),
      role: z.enum(ROLES),
    }),
  ),
  categories: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      description: z.string().nullable().optional(),
      defaultPriority: z.enum(PRIORITIES),
      slaHours: z.number().int(),
    }),
  ),
  parameters: z.record(z.string()),
  tickets: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      category: z.string(),
      priority: z.enum(PRIORITIES).optional(),
      requester: z.string().email(),
      createdHoursAgo: z.number().positive(),
      steps: z.array(stepSchema),
    }),
  ),
});
export type SeedData = z.infer<typeof seedSchema>;

export function loadSeedData(file = path.join(SEED_DIR, 'seed-data.json')): SeedData {
  return seedSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
}

export interface SeedSummary {
  users: number;
  categories: number;
  tickets: number;
}

export async function seedDatabase(
  db: Database,
  config: AppConfig,
  logger: Logger,
  data: SeedData = loadSeedData(),
  baseNow: Date = new Date(),
): Promise<SeedSummary> {
  let current = baseNow;
  const clock = () => current;
  const { repositories, services } = buildContainer({ config, db, logger, now: clock });
  const summary: SeedSummary = { users: 0, categories: 0, tickets: 0 };
  const nowIso = baseNow.toISOString();

  // 1. Users (bcrypt hash only - plain-text passwords never appear in code or data)
  const userPasswordHash = data.demoPasswordHash || DEFAULT_DEMO_PASSWORD_HASH;
  for (const user of data.users) {
    if (!repositories.users.findCredentialsByEmail(user.email)) {
      repositories.users.insert({ ...user, passwordHash: userPasswordHash }, nowIso);
      summary.users += 1;
    }
  }

  // 2. Categories
  for (const category of data.categories) {
    if (!repositories.categories.findByCode(category.code)) {
      repositories.categories.insert({ ...category, description: category.description ?? null }, nowIso);
      summary.categories += 1;
    }
  }

  // 3. Parameters with their code defaults (AUTO_ASSIGN off while demo history is replayed)
  services.parameters.ensureDefaults();

  // 4. Demo tickets - only into an empty database
  if (repositories.tickets.count({}) === 0) {
    const actorFor = (email: string): AuthUser => {
      const creds = repositories.users.findCredentialsByEmail(email);
      if (!creds) throw new Error(`Seed references unknown user ${email}`);
      return { id: creds.id, role: creds.role, name: creds.fullName };
    };
    const userId = (email: string): number => actorFor(email).id;

    // Oldest first, so ticket numbers follow creation time.
    const ordered = [...data.tickets].sort((a, b) => b.createdHoursAgo - a.createdHoursAgo);
    for (const t of ordered) {
      current = new Date(baseNow.getTime() - t.createdHoursAgo * HOUR_MS);
      const category = repositories.categories.findByCode(t.category);
      if (!category) throw new Error(`Seed references unknown category ${t.category}`);
      const ticket = await services.tickets.create(
        { title: t.title, description: t.description, categoryId: category.id, priority: t.priority },
        actorFor(t.requester),
      );
      for (const step of t.steps) {
        current = new Date(current.getTime() + (step.afterHours ?? 1) * HOUR_MS);
        const actor = actorFor(step.by);
        if (step.action === 'assign') {
          await services.tickets.assign(ticket.id, { assigneeId: userId(step.to) }, actor);
        } else if (step.action === 'transition') {
          await services.tickets.transition(ticket.id, { toStatus: step.to, remarks: step.remarks }, actor);
        } else {
          await services.comments.add(ticket.id, step.body, actor);
        }
      }
      summary.tickets += 1;
    }
  }

  // 5. Final parameter values from the seed file (direct write: initial state, not an admin change)
  current = baseNow;
  for (const [key, value] of Object.entries(data.parameters)) {
    const definition = PARAMETER_DEFINITIONS[key as ParameterKey];
    if (!definition) throw new Error(`Seed references unknown parameter ${key}`);
    repositories.parameters.upsert({ key, value, valueType: definition.valueType, description: definition.description, updatedBy: null, updatedAt: nowIso });
  }

  logger.info(summary, 'seed completed');
  return summary;
}
