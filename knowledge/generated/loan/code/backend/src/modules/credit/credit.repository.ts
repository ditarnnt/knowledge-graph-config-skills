/**
 * Implements: TC-16, TC-26, LON-F15, LON-F16, LON-F17, LON-F18, ENT-10
 */
import { BaseRepository } from '../../db/base';
import type { CreditRow } from './credit.types';

export class CreditRepository extends BaseRepository {
  find(applicationId: number): CreditRow | undefined {
    return this.one<CreditRow>('SELECT * FROM credit_assessments WHERE application_id = ?', applicationId);
  }

  insert(c: Omit<CreditRow, 'id' | 'adjustedLimit' | 'limitAdjustReason' | 'score' | 'riskBand' | 'scoredAt' | 'scoreAttempts' | 'analystId'>): void {
    this.run(
      `INSERT INTO credit_assessments (application_id, tob_result, tob_detail, calculated_limit, structure_amount, structure_tenor,
                                       instalment, annual_rate, params_snapshot, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      c.applicationId, c.tobResult, c.tobDetail, c.calculatedLimit, c.structureAmount, c.structureTenor,
      c.instalment, c.annualRate, c.paramsSnapshot, c.updatedAt,
    );
  }

  setScore(applicationId: number, score: number | null, band: string | null, attempts: number, nowIso: string): void {
    this.run(
      'UPDATE credit_assessments SET score = ?, risk_band = ?, scored_at = ?, score_attempts = ?, updated_at = ? WHERE application_id = ?',
      score, band, score === null ? null : nowIso, attempts, nowIso, applicationId,
    );
  }

  setLimit(applicationId: number, limit: number, reason: string, structureAmount: number, instalment: number, analystId: number, nowIso: string): void {
    this.run(
      `UPDATE credit_assessments SET adjusted_limit = ?, limit_adjust_reason = ?, structure_amount = ?, instalment = ?,
                                     analyst_id = ?, updated_at = ? WHERE application_id = ?`,
      limit, reason, structureAmount, instalment, analystId, nowIso, applicationId,
    );
  }

  setStructure(applicationId: number, amount: number, tenor: number, instalment: number, analystId: number, nowIso: string): void {
    this.run(
      'UPDATE credit_assessments SET structure_amount = ?, structure_tenor = ?, instalment = ?, analyst_id = ?, updated_at = ? WHERE application_id = ?',
      amount, tenor, instalment, analystId, nowIso, applicationId,
    );
  }

  setAnalyst(applicationId: number, analystId: number, nowIso: string): void {
    this.run('UPDATE credit_assessments SET analyst_id = ?, updated_at = ? WHERE application_id = ?', analystId, nowIso, applicationId);
  }
}
