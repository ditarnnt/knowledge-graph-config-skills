/** SQL for the categories table. */
import type { SQLInputValue } from 'node:sqlite';
import type { Priority } from '../../common/types';
import type { Database } from '../../db/connection';
import { toDbBoolean } from '../../db/sql';
import type { Category, CategoryChanges, NewCategory } from './categories.types';

interface CategoryRow {
  id: number;
  code: string;
  name: string;
  description: string | null;
  default_priority: Priority;
  sla_hours: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

const COLUMNS = 'id, code, name, description, default_priority, sla_hours, is_active, created_at, updated_at';

const toCategory = (r: CategoryRow): Category => ({
  id: r.id,
  code: r.code,
  name: r.name,
  description: r.description,
  defaultPriority: r.default_priority,
  slaHours: r.sla_hours,
  isActive: r.is_active === 1,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** camelCase field -> column for partial updates (allow-list, never user-controlled column names). */
const UPDATABLE_COLUMNS: Record<keyof CategoryChanges, string> = {
  name: 'name',
  description: 'description',
  defaultPriority: 'default_priority',
  slaHours: 'sla_hours',
  isActive: 'is_active',
};

export class CategoriesRepository {
  constructor(private readonly db: Database) {}

  findAll(includeInactive: boolean): Category[] {
    const where = includeInactive ? '' : 'WHERE is_active = 1';
    const rows = this.db.prepare(`SELECT ${COLUMNS} FROM categories ${where} ORDER BY name`).all() as unknown as CategoryRow[];
    return rows.map(toCategory);
  }

  findById(id: number): Category | undefined {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM categories WHERE id = :id`).get({ id }) as CategoryRow | undefined;
    return row ? toCategory(row) : undefined;
  }

  findByCode(code: string): Category | undefined {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM categories WHERE code = :code`).get({ code }) as CategoryRow | undefined;
    return row ? toCategory(row) : undefined;
  }

  /** Case-insensitive name lookup (column is COLLATE NOCASE). */
  findByName(name: string): Category | undefined {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM categories WHERE name = :name`).get({ name }) as CategoryRow | undefined;
    return row ? toCategory(row) : undefined;
  }

  insert(category: NewCategory, now: string): number {
    const result = this.db
      .prepare(
        `INSERT INTO categories (code, name, description, default_priority, sla_hours, is_active, created_at, updated_at)
         VALUES (:code, :name, :description, :defaultPriority, :slaHours, 1, :now, :now)`,
      )
      .run({ ...category, now });
    return Number(result.lastInsertRowid);
  }

  update(id: number, changes: CategoryChanges, now: string): void {
    const sets: string[] = [];
    const params: Record<string, SQLInputValue> = { id, now };
    for (const [field, value] of Object.entries(changes) as Array<[keyof CategoryChanges, CategoryChanges[keyof CategoryChanges]]>) {
      if (value === undefined) continue;
      sets.push(`${UPDATABLE_COLUMNS[field]} = :${field}`);
      params[field] = typeof value === 'boolean' ? toDbBoolean(value) : value;
    }
    if (sets.length === 0) return;
    this.db.prepare(`UPDATE categories SET ${sets.join(', ')}, updated_at = :now WHERE id = :id`).run(params);
  }

  delete(id: number): void {
    this.db.prepare('DELETE FROM categories WHERE id = :id').run({ id });
  }

  countTickets(id: number): number {
    return (this.db.prepare('SELECT COUNT(*) AS total FROM tickets WHERE category_id = :id').get({ id }) as { total: number }).total;
  }
}
