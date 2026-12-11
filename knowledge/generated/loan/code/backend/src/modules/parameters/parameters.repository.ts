/**
 * Implements: TC-22, TC-26, LON-F30, ENT-21
 */
import { BaseRepository } from '../../db/base';
import type { ParameterRow } from './parameters.types';

export class ParametersRepository extends BaseRepository {
  list(): ParameterRow[] {
    return this.all<ParameterRow>('SELECT * FROM parameters ORDER BY key');
  }

  find(key: string): ParameterRow | undefined {
    return this.one<ParameterRow>('SELECT * FROM parameters WHERE key = ?', key);
  }

  insertIfMissing(row: Omit<ParameterRow, 'updatedBy'>, updatedBy: number | null): void {
    this.run(
      `INSERT OR IGNORE INTO parameters (key, value, value_type, min_value, max_value, description, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      row.key,
      row.value,
      row.valueType,
      row.minValue,
      row.maxValue,
      row.description,
      updatedBy,
      row.updatedAt,
    );
  }

  update(key: string, value: string, updatedBy: number | null, updatedAt: string): void {
    this.run('UPDATE parameters SET value = ?, updated_by = ?, updated_at = ? WHERE key = ?', value, updatedBy, updatedAt, key);
  }
}
