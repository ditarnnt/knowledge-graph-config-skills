/**
 * Implements: TC-26, TC-09, LON-NF05
 * Database CLI used by the npm scripts:
 *   npm run db:migrate   -> apply pending migrations
 *   npm run db:seed      -> migrate + insert synthetic demo data (idempotent)
 *   npm run db:reset     -> DELETE the local DB file and uploaded files, then migrate + seed
 */
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { ConfigError, loadConfig, loadDotEnvFile, type AppConfig } from '../config/env';
import { createLogger } from '../common/logger';
import { openDatabase } from './connection';
import { runMigrations } from './migrate';
import { seedDatabase } from './seed';

function removeDatabaseFiles(config: AppConfig): void {
  if (config.dbFile === ':memory:') return;
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${config.dbFile}${suffix}`;
    if (existsSync(file)) rmSync(file);
  }
  if (existsSync(config.uploadDir)) rmSync(config.uploadDir, { recursive: true, force: true });
}

async function main(command: string | undefined): Promise<void> {
  loadDotEnvFile();
  const config = loadConfig();
  const logger = createLogger(config.logLevel === 'silent' ? 'silent' : 'info');

  if (command === 'reset') {
    if (config.nodeEnv === 'production') throw new Error('db:reset is disabled when NODE_ENV=production');
    removeDatabaseFiles(config);
    logger.info({ dbFile: path.relative(process.cwd(), config.dbFile) }, 'database removed');
  }
  if (command !== 'migrate' && command !== 'seed' && command !== 'reset') {
    throw new Error('Usage: cli.ts <migrate|seed|reset>');
  }

  const db = openDatabase(config.dbFile);
  try {
    const applied = runMigrations(db, logger);
    logger.info({ applied: applied.length }, 'migrations up to date');
    if (command === 'seed' || command === 'reset') {
      await seedDatabase(db, config, logger);
    }
  } finally {
    db.close();
  }
}

main(process.argv[2]).catch((err: unknown) => {
  console.error(err instanceof ConfigError ? err.message : err);
  process.exit(1);
});
