/**
 * Implements: TC-17, TC-26, LON-F21, LON-F23, ENT-12, ENT-13
 */
import { BaseRepository } from '../../db/base';
import type { LetterRow, LetterStatus, LetterType, ReviewRow } from './letters.types';

export class LettersRepository extends BaseRepository {
  insert(l: { applicationId: number; letterType: LetterType; version: number; content: string; status: LetterStatus }, nowIso: string): number {
    return this.run(
      'INSERT INTO letters (application_id, letter_type, version, content, status, generated_at) VALUES (?, ?, ?, ?, ?, ?)',
      l.applicationId, l.letterType, l.version, l.content, l.status, nowIso,
    ).id;
  }

  findById(id: number): LetterRow | undefined {
    return this.one<LetterRow>('SELECT * FROM letters WHERE id = ?', id);
  }

  listByApplication(applicationId: number): LetterRow[] {
    return this.all<LetterRow>('SELECT * FROM letters WHERE application_id = ? ORDER BY letter_type, version', applicationId);
  }

  latest(applicationId: number, type: LetterType): LetterRow | undefined {
    return this.one<LetterRow>(
      'SELECT * FROM letters WHERE application_id = ? AND letter_type = ? ORDER BY version DESC LIMIT 1',
      applicationId, type,
    );
  }

  maxVersion(applicationId: number, type: LetterType): number {
    return this.scalar('SELECT COALESCE(MAX(version), 0) FROM letters WHERE application_id = ? AND letter_type = ?', applicationId, type);
  }

  setStatus(id: number, status: LetterStatus): void {
    this.run('UPDATE letters SET status = ? WHERE id = ?', status, id);
  }

  insertReview(r: { letterId: number; step: string; decision: string; remarks: string | null; reviewerId: number }, nowIso: string): void {
    this.run(
      'INSERT INTO letter_reviews (letter_id, step, decision, remarks, reviewer_id, reviewed_at) VALUES (?, ?, ?, ?, ?, ?)',
      r.letterId, r.step, r.decision, r.remarks, r.reviewerId, nowIso,
    );
  }

  reviews(letterId: number): Array<ReviewRow & { reviewerName: string }> {
    return this.all(
      `SELECT r.*, u.full_name AS reviewer_name FROM letter_reviews r JOIN users u ON u.id = r.reviewer_id
       WHERE r.letter_id = ? ORDER BY r.id`,
      letterId,
    );
  }
}
