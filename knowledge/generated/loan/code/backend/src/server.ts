/**
 * Implements: TC-01, TC-09, LON-NF04
 * Process bootstrap: load .env -> validate config -> open DB -> migrate -> defaults -> listen.
 * Handles SIGINT/SIGTERM for a graceful shutdown.
 */
import { createAppWithContainer } from './app';
import { ConfigError, loadConfig, loadDotEnvFile } from './config/env';
import { createLogger } from './common/logger';
import { openDatabase } from './db/connection';
import { runMigrations } from './db/migrate';

function main(): void {
  loadDotEnvFile();
  const config = loadConfig();
  const logger = createLogger(config.logLevel);
  if (config.usingPlaceholderSecret) {
    logger.warn('JWT_SECRET is the local-development placeholder - never use it outside your machine');
  }

  const db = openDatabase(config.dbFile);
  runMigrations(db, logger);

  const { app, container } = createAppWithContainer({ config, db, logger });
  container.services.parameters.ensureDefaults();
  container.services.settings.ensureDefaults();
  if (config.schedulerEnabled) container.dailyJob.start();

  const server = app.listen(config.port, () => {
    logger.info({ port: config.port, env: config.nodeEnv }, `Loan POC API listening on http://localhost:${config.port}/api/v1`);
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'shutting down');
    container.dailyJob.stop();
    server.close(() => {
      db.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

try {
  main();
} catch (err) {
  if (err instanceof ConfigError) {
    console.error(err.message);
  } else {
    console.error('Failed to start Loan POC API', err);
  }
  process.exit(1);
}
