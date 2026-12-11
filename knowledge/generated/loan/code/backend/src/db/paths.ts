/**
 * Implements: TC-26
 * Locations of the SQL migrations and seed data (outside the backend package, shared by docs).
 */
import path from 'node:path';

// src/db (or dist/db) -> backend -> app root
export const APP_ROOT = path.resolve(__dirname, '..', '..', '..');
export const MIGRATIONS_DIR = path.join(APP_ROOT, 'database', 'migrations');
export const SEED_DIR = path.join(APP_ROOT, 'database', 'seed');
