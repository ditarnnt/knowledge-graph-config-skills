/**
 * Implements: TC-16, TC-26, LON-F20, ENT-11
 */
import { BaseRepository } from '../../db/base';
import type { ApprovalRow } from './approval.types';

export class ApprovalRepository extends BaseRepository {
  insert(a: { applicationId: number; tier: number; decision: string; note: string | null; approverId: number }, nowIso: string): void {
    this.run(
      'INSERT INTO approvals (application_id, tier, decision, note, approver_id, decided_at) VALUES (?, ?, ?, ?, ?, ?)',
      a.applicationId, a.tier, a.decision, a.note, a.approverId, nowIso,
    );
  }

  listByApplication(applicationId: number): ApprovalRow[] {
    return this.all<ApprovalRow>('SELECT * FROM approvals WHERE application_id = ? ORDER BY id', applicationId);
  }
}
