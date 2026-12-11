/**
 * Implements: TC-26, LON-NF05
 * Database connection + transaction helper.
 *
 * Persistence uses Node's built-in `node:sqlite` (synchronous DatabaseSync, no native add-on).
 * All SQL lives in `modules/<module>/<module>.repository.ts`, so swapping to another engine
 * (e.g. PostgreSQL) means re-implementing repositories + this file only.
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Database = DatabaseSync;

export function openDatabase(file: string): Database {
  if (file !== ':memory:') {
    mkdirSync(path.dirname(file), { recursive: true });
  }
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  if (file !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  return db;
}

/** Runs `work` inside a transaction. Nested calls join the outer transaction. */
export type TransactionRunner = <T>(work: () => T) => T;

/**
 * Creates the transaction runner for a connection.
 * NOTE: with the synchronous node:sqlite driver the `work` callback must be synchronous
 * (no `await` inside) so that no other request can interleave on the same connection.
 */
export function createTransactionRunner(db: Database): TransactionRunner {
  let depth = 0;
  return <T>(work: () => T): T => {
    if (depth > 0) return work();
    db.exec('BEGIN IMMEDIATE');
    depth += 1;
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    } finally {
      depth -= 1;
    }
  };
}

/** True when an error is a SQLite UNIQUE constraint violation. */
export function isUniqueViolation(err: unknown): boolean {
  return err instanceof Error && /UNIQUE constraint failed/i.test(err.message);
}
