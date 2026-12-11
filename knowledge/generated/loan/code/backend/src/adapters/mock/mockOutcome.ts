/**
 * Implements: TC-25, INT-02, INT-03, INT-04, INT-05, INT-06, INT-07, INT-08, INT-09, INT-10, INT-11, INT-12, INT-13,
 *             ASM-045, LON-NF11
 * The deterministic outcome table (TSD section 5.2, ASM-045). All outcomes derive from the 16-digit
 * national ID so a tester can choose any result by choosing the applicant's national ID.
 *
 *   units digit 1..9 picks the check: 1 DHN, 2 CENTRAL_DEDUP, 3 ICR_INTERNAL, 4 DUKCAPIL, 5 NPWP,
 *                                      6 SLIK_DEDUP, 7 SLIK_RULES, 8 AML, 9 ICR_EXTERNAL
 *   tens digit:  8 = Hit, 9 = persistent Error, 7 = transient Error (first call Error, first retry Clear)
 *   last two digits 90 = scoring persistent Error, 70 = scoring transient Error,
 *                   10 = core banking Error, 20 = CEMTEX Error
 *   score = the three digits before the last two digits
 *   anything else = Clear
 */
import type { CheckType } from '../../common/types';

export const CHECK_BY_UNITS_DIGIT: Readonly<Record<string, CheckType>> = {
  '1': 'DHN',
  '2': 'CENTRAL_DEDUP',
  '3': 'ICR_INTERNAL',
  '4': 'DUKCAPIL',
  '5': 'NPWP',
  '6': 'SLIK_DEDUP',
  '7': 'SLIK_RULES',
  '8': 'AML',
  '9': 'ICR_EXTERNAL',
};

export type MockCheckOutcome = 'CLEAR' | 'HIT' | 'ERROR';

export function lastTwo(nationalId: string): string {
  return nationalId.slice(-2);
}

/** Outcome of one check for a national ID on call number `attempt` (0 = first call). */
export function checkOutcome(type: CheckType, nationalId: string, attempt: number): MockCheckOutcome {
  const tail = lastTwo(nationalId);
  const tens = tail[0];
  const units = tail[1];
  if (CHECK_BY_UNITS_DIGIT[units] !== type) return 'CLEAR';
  if (tens === '8') return 'HIT';
  if (tens === '9') return 'ERROR';
  if (tens === '7') return attempt === 0 ? 'ERROR' : 'CLEAR';
  return 'CLEAR';
}

export type MockScoreOutcome = { ok: true; score: number } | { ok: false };

/** Scoring outcome: Error for 90 / 70 endings, otherwise the three digits before the last two. */
export function scoreOutcome(nationalId: string, attempt: number): MockScoreOutcome {
  const tail = lastTwo(nationalId);
  if (tail === '90') return { ok: false };
  if (tail === '70' && attempt === 0) return { ok: false };
  const digits = nationalId.slice(-5, -2);
  const score = Number.parseInt(digits, 10);
  return { ok: true, score: Number.isNaN(score) ? 0 : score };
}

export const coreBankingFails = (nationalId: string): boolean => lastTwo(nationalId) === '10';
export const cemtexFails = (nationalId: string): boolean => lastTwo(nationalId) === '20';
