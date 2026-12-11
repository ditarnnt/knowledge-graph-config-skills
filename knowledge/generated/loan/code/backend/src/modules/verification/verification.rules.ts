/**
 * Implements: TC-15, LON-F14, BRL-33
 * Pure rule: when all verifications are recorded the overall result is decided automatically:
 * any Failed -> Not Verified; else all Passed -> Verified; else (an Inconclusive present) -> Refer.
 */
import type { OverallResult, VerificationOutcome } from './verification.types';

export function overall(results: ReadonlyArray<VerificationOutcome | null>): OverallResult | null {
  if (results.length === 0 || results.some((r) => r === null)) return null;
  if (results.some((r) => r === 'FAILED')) return 'NOT_VERIFIED';
  if (results.every((r) => r === 'PASSED')) return 'VERIFIED';
  return 'REFER';
}
