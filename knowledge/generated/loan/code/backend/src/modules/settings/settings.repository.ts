/**
 * Implements: TC-22, TC-26, LON-F12, LON-F25, LON-F30, ENT-16, ENT-22
 */
import { BaseRepository } from '../../db/base';
import { toBool } from '../../db/sql';
import type { CopItem, Requirement, StrategyRow } from './settings.types';

type CopDb = Omit<CopItem, 'isActive'> & { isActive: number };
const toCop = (r: CopDb): CopItem => ({ ...r, isActive: toBool(r.isActive) });

export class SettingsRepository extends BaseRepository {
  strategy(segment?: string): StrategyRow[] {
    return segment
      ? this.all<StrategyRow>('SELECT * FROM verification_strategy WHERE segment = ? ORDER BY rowid', segment)
      : this.all<StrategyRow>('SELECT * FROM verification_strategy ORDER BY rowid');
  }

  strategyRow(segment: string, type: string): StrategyRow | undefined {
    return this.one<StrategyRow>('SELECT * FROM verification_strategy WHERE segment = ? AND verification_type = ?', segment, type);
  }

  upsertStrategy(segment: string, type: string, requirement: Requirement): void {
    this.run(
      `INSERT INTO verification_strategy (segment, verification_type, requirement) VALUES (?, ?, ?)
       ON CONFLICT (segment, verification_type) DO UPDATE SET requirement = excluded.requirement`,
      segment, type, requirement,
    );
  }

  copItems(activeOnly = false): CopItem[] {
    return this.all<CopDb>(`SELECT * FROM cop_items${activeOnly ? ' WHERE is_active = 1' : ''} ORDER BY sort_order, id`).map(toCop);
  }

  copItem(id: number): CopItem | undefined {
    const r = this.one<CopDb>('SELECT * FROM cop_items WHERE id = ?', id);
    return r ? toCop(r) : undefined;
  }

  insertCop(label: string): number {
    const next = this.scalar('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM cop_items');
    return this.run('INSERT INTO cop_items (label, sort_order, is_active) VALUES (?, ?, 1)', label, next).id;
  }

  updateCop(id: number, c: { label: string; sortOrder: number; isActive: boolean }): void {
    this.run('UPDATE cop_items SET label = ?, sort_order = ?, is_active = ? WHERE id = ?', c.label, c.sortOrder, c.isActive ? 1 : 0, id);
  }

  countCop(): number {
    return this.scalar('SELECT COUNT(*) FROM cop_items');
  }
}
