/**
 * Implements: TC-14, TC-26, LON-F08, LON-F09, LON-F10, ENT-08
 */
import { BaseRepository } from '../../db/base';
import type { CheckType } from '../../common/types';
import type { CheckResult, CheckRow } from './checks.types';

export class ChecksRepository extends BaseRepository {
  list(applicationId: number): CheckRow[] {
    return this.all<CheckRow>('SELECT * FROM check_results WHERE application_id = ? ORDER BY id', applicationId);
  }

  find(applicationId: number, type: CheckType): CheckRow | undefined {
    return this.one<CheckRow>('SELECT * FROM check_results WHERE application_id = ? AND check_type = ?', applicationId, type);
  }

  /** Insert on first run; on a rerun the result is replaced and the retry counter kept (upsert, BRL-24). */
  upsert(r: { applicationId: number; checkType: CheckType; result: CheckResult; reference: string; message: string; retryCount: number }, nowIso: string): void {
    this.run(
      `INSERT INTO check_results (application_id, check_type, result, reference, message, retry_count, checked_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (application_id, check_type)
       DO UPDATE SET result = excluded.result, reference = excluded.reference, message = excluded.message,
                     retry_count = excluded.retry_count, checked_at = excluded.checked_at`,
      r.applicationId, r.checkType, r.result, r.reference, r.message, r.retryCount, nowIso,
    );
  }

  decide(applicationId: number, type: CheckType, decision: 'PROCEED' | 'REJECT', reason: string, userId: number, nowIso: string): void {
    this.run(
      `UPDATE check_results SET hit_decision = ?, hit_reason = ?, decided_by = ?, decided_at = ?
       WHERE application_id = ? AND check_type = ?`,
      decision, reason, userId, nowIso, applicationId, type,
    );
  }

  /** Removes all results of an application (recontest accepted into DATA_CHECK: the nine checks run again). */
  clear(applicationId: number): void {
    this.run('DELETE FROM check_results WHERE application_id = ?', applicationId);
  }
}
