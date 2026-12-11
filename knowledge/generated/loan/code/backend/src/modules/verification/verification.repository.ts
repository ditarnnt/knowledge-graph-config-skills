/**
 * Implements: TC-15, TC-26, LON-F12, LON-F13, ENT-09
 */
import { BaseRepository } from '../../db/base';
import type { VerificationOutcome, VerificationRow } from './verification.types';

export class VerificationRepository extends BaseRepository {
  list(applicationId: number): Array<VerificationRow & { verifierName: string | null }> {
    return this.all(
      `SELECT v.*, u.full_name AS verifier_name FROM verification_results v
       LEFT JOIN users u ON u.id = v.verifier_id WHERE v.application_id = ? ORDER BY v.id`,
      applicationId,
    );
  }

  find(applicationId: number, type: string): VerificationRow | undefined {
    return this.one<VerificationRow>('SELECT * FROM verification_results WHERE application_id = ? AND verification_type = ?', applicationId, type);
  }

  insert(applicationId: number, type: string, requirement: 'REQUIRED' | 'OPTIONAL'): void {
    this.run(
      'INSERT OR IGNORE INTO verification_results (application_id, verification_type, requirement) VALUES (?, ?, ?)',
      applicationId, type, requirement,
    );
  }

  record(applicationId: number, type: string, result: VerificationOutcome, note: string | null, verifierId: number, nowIso: string): void {
    this.run(
      `UPDATE verification_results SET result = ?, note = ?, verifier_id = ?, recorded_at = ?
       WHERE application_id = ? AND verification_type = ?`,
      result, note, verifierId, nowIso, applicationId, type,
    );
  }

  resetAll(applicationId: number): void {
    this.run('UPDATE verification_results SET result = NULL, note = NULL, verifier_id = NULL, recorded_at = NULL WHERE application_id = ?', applicationId);
  }
}
