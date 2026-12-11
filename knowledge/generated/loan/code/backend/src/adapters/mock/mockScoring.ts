/**
 * Implements: TC-25, INT-11, LON-F18
 * Deterministic mock of the scoring system: score = the three digits before the last two digits of the
 * national ID; endings 90 / 70 return Error (ASM-045).
 */
import type { ApplicantRef, ScoringPort, ScoreResponse } from '../ports';
import { scoreOutcome } from './mockOutcome';

export class MockScoringAdapter implements ScoringPort {
  score(applicant: ApplicantRef, attempt: number): ScoreResponse {
    const outcome = scoreOutcome(applicant.nationalId, attempt);
    return outcome.ok ? { ok: true, score: outcome.score } : { ok: false, message: 'Scoring service unavailable (mock)' };
  }
}
