/**
 * Implements: TC-26, LON-NF05
 * Forward-only SQL migrations.
 * Files in database/migrations named NNN_description.sql are applied in order, once each,
 * and recorded in `schema_migrations`. Never edit an applied migration - add a new file.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Logger } from '../common/logger';
import type { Database } from './connection';
import { MIGRATIONS_DIR } from './paths';

const MIGRATION_FILE = /^\d{3}_[a-z0-9_]+\.sql$/;

export function runMigrations(db: Database, logger?: Logger, dir: string = MIGRATIONS_DIR): string[] {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version    TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  )`);

  const applied = new Set(
    (db.prepare('SELECT version FROM schema_migrations').all() as Array<{ version: string }>).map((r) => r.version),
  );
  const files = readdirSync(dir).filter((f) => MIGRATION_FILE.test(f)).sort();
  const newlyApplied: string[] = [];

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(path.join(dir, file), 'utf8');
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(file, new Date().toISOString());
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    newlyApplied.push(file);
    logger?.info({ migration: file }, 'migration applied');
  }
  return newlyApplied;
}
