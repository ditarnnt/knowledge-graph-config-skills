/**
 * Implements: TC-19, TC-26, LON-F25, LON-F26, ENT-15, ENT-17
 */
import { BaseRepository } from '../../db/base';
import type { DisbursementRow } from './disbursement.types';

export class DisbursementRepository extends BaseRepository {
  find(applicationId: number): DisbursementRow | undefined {
    return this.one<DisbursementRow>('SELECT * FROM disbursements WHERE application_id = ?', applicationId);
  }

  count(): number {
    return this.scalar('SELECT COUNT(*) FROM disbursements');
  }

  insert(d: Omit<DisbursementRow, 'id'>): void {
    this.run(
      `INSERT INTO disbursements (application_id, loan_account_no, cemtex_ref, cemtex_record, amount, tenor_months, disbursed_by, disbursed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      d.applicationId, d.loanAccountNo, d.cemtexRef, d.cemtexRecord, d.amount, d.tenorMonths, d.disbursedBy, d.disbursedAt,
    );
  }

  ticks(applicationId: number): Array<{ copItemId: number; tickedBy: string; tickedAt: string }> {
    return this.all(
      `SELECT t.cop_item_id, u.full_name AS ticked_by, t.ticked_at FROM cop_ticks t JOIN users u ON u.id = t.ticked_by
       WHERE t.application_id = ?`,
      applicationId,
    );
  }

  tick(applicationId: number, itemId: number, userId: number, nowIso: string): boolean {
    return this.run(
      'INSERT OR IGNORE INTO cop_ticks (application_id, cop_item_id, ticked_by, ticked_at) VALUES (?, ?, ?, ?)',
      applicationId, itemId, userId, nowIso,
    ).changes > 0;
  }
}
