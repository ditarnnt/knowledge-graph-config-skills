/** SQL for system_parameters. */
import type { Database } from '../../db/connection';
import type { ParameterValueType, SystemParameter } from './parameters.types';

interface ParameterRow {
  key: string;
  value: string;
  value_type: ParameterValueType;
  description: string;
  updated_by: number | null;
  updated_by_name: string | null;
  updated_at: string;
}

const SELECT_PARAMETERS = `
  SELECT p.key, p.value, p.value_type, p.description, p.updated_by, u.full_name AS updated_by_name, p.updated_at
    FROM system_parameters p
    LEFT JOIN users u ON u.id = p.updated_by`;

const toParameter = (r: ParameterRow): SystemParameter => ({
  key: r.key,
  value: r.value,
  valueType: r.value_type,
  description: r.description,
  updatedBy: r.updated_by,
  updatedByName: r.updated_by_name,
  updatedAt: r.updated_at,
});

export class ParametersRepository {
  constructor(private readonly db: Database) {}

  findAll(): SystemParameter[] {
    const rows = this.db.prepare(`${SELECT_PARAMETERS} ORDER BY p.key`).all() as unknown as ParameterRow[];
    return rows.map(toParameter);
  }

  findByKey(key: string): SystemParameter | undefined {
    const row = this.db.prepare(`${SELECT_PARAMETERS} WHERE p.key = :key`).get({ key }) as ParameterRow | undefined;
    return row ? toParameter(row) : undefined;
  }

  upsert(param: { key: string; value: string; valueType: ParameterValueType; description: string; updatedBy: number | null; updatedAt: string }): void {
    this.db
      .prepare(
        `INSERT INTO system_parameters (key, value, value_type, description, updated_by, updated_at)
         VALUES (:key, :value, :valueType, :description, :updatedBy, :updatedAt)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
      )
      .run(param);
  }

  updateValue(key: string, value: string, updatedBy: number, updatedAt: string): void {
    this.db
      .prepare('UPDATE system_parameters SET value = :value, updated_by = :updatedBy, updated_at = :updatedAt WHERE key = :key')
      .run({ key, value, updatedBy, updatedAt });
  }
}
