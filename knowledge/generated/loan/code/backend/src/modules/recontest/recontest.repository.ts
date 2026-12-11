/**
 * Implements: TC-20, TC-26, LON-F29, ENT-19
 */
import { BaseRepository } from '../../db/base';
import type { RecontestRow } from './recontest.types';

export class RecontestRepository extends BaseRepository {
  find(applicationId: number): RecontestRow | undefined {
    return this.one<RecontestRow>('SELECT * FROM recontests WHERE application_id = ?', applicationId);
  }

  insert(r: { applicationId: number; reason: string; fromStatus: string; startedBy: number }, nowIso: string): void {
    this.run(
      'INSERT INTO recontests (application_id, reason, from_status, started_by, started_at) VALUES (?, ?, ?, ?, ?)',
      r.applicationId, r.reason, r.fromStatus, r.startedBy, nowIso,
    );
  }

  decide(applicationId: number, outcome: 'ACCEPTED' | 'DECLINED', note: string, userId: number, nowIso: string): void {
    this.run(
      'UPDATE recontests SET outcome = ?, outcome_note = ?, decided_by = ?, decided_at = ? WHERE application_id = ?',
      outcome, note, userId, nowIso, applicationId,
    );
  }
}
