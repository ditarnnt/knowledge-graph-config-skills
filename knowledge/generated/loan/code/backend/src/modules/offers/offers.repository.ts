/**
 * Implements: TC-18, TC-26, LON-F22, ENT-14
 */
import { BaseRepository } from '../../db/base';
import type { OfferRow } from './offers.types';

export class OffersRepository extends BaseRepository {
  insert(o: { applicationId: number; tokenHash: string; expiresAt: string }, nowIso: string): number {
    return this.run(
      'INSERT INTO offers (application_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)',
      o.applicationId, o.tokenHash, o.expiresAt, nowIso,
    ).id;
  }

  findByHash(hash: string): OfferRow | undefined {
    return this.one<OfferRow>('SELECT * FROM offers WHERE token_hash = ?', hash);
  }

  latest(applicationId: number): OfferRow | undefined {
    return this.one<OfferRow>('SELECT * FROM offers WHERE application_id = ? ORDER BY id DESC LIMIT 1', applicationId);
  }

  markAnswered(id: number, answer: 'ACCEPT' | 'DECLINE', reason: string | null, nowIso: string): void {
    this.run('UPDATE offers SET answer = ?, answer_reason = ?, used_at = ? WHERE id = ?', answer, reason, nowIso, id);
  }

  /** Offers that were never answered and are past their expiry time. */
  dueForExpiry(nowIso: string): Array<{ id: number; applicationId: number }> {
    return this.all('SELECT id, application_id FROM offers WHERE used_at IS NULL AND expires_at < ?', nowIso);
  }
}
