/**
 * Implements: TC-26, LON-NF05
 * Thin helpers shared by all repositories. All SQL stays in the repositories (DEC-009);
 * this base only wraps the synchronous node:sqlite calls and maps snake_case rows to camelCase.
 */
import type { Database } from './connection';

type Row = Record<string, unknown>;
export type SqlValue = string | number | null;

const toCamel = (key: string): string => key.replace(/_([a-z0-9])/g, (_m, c: string) => c.toUpperCase());

/** snake_case row -> camelCase object (shallow). */
export function camelize<T>(row: Row): T {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) out[toCamel(key)] = value;
  return out as T;
}

export class BaseRepository {
  constructor(protected readonly db: Database) {}

  protected one<T>(sql: string, ...params: SqlValue[]): T | undefined {
    const row = this.db.prepare(sql).get(...params) as Row | undefined;
    return row ? camelize<T>(row) : undefined;
  }

  protected all<T>(sql: string, ...params: SqlValue[]): T[] {
    return (this.db.prepare(sql).all(...params) as Row[]).map((r) => camelize<T>(r));
  }

  protected scalar(sql: string, ...params: SqlValue[]): number {
    const row = this.db.prepare(sql).get(...params) as Row | undefined;
    if (!row) return 0;
    const value = Object.values(row)[0];
    return typeof value === 'number' ? value : Number(value ?? 0);
  }

  /** Runs INSERT / UPDATE / DELETE and returns the new row id (inserts) or the changed row count. */
  protected run(sql: string, ...params: SqlValue[]): { id: number; changes: number } {
    const res = this.db.prepare(sql).run(...params);
    return { id: Number(res.lastInsertRowid), changes: Number(res.changes) };
  }
}
