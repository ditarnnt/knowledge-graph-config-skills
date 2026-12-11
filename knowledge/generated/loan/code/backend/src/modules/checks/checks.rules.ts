/**
 * Implements: TC-14, LON-F10, LON-F11, BRL-26, BRL-27
 * Pure rule: the application moves from Data checking to Verification only when all nine checks are
 * Clear or Hit (none missing, none in Error), every Hit has a Proceed decision and, when EDD was
 * triggered, the EDD task is completed.
 */
import { CHECK_TYPES } from '../../common/types';
import type { CheckRow } from './checks.types';

export function canProceed(checks: readonly CheckRow[], eddTriggered: boolean, eddDone: boolean): boolean {
  if (CHECK_TYPES.some((t) => !checks.some((c) => c.checkType === t))) return false;
  if (checks.some((c) => c.result === 'ERROR')) return false;
  if (checks.some((c) => c.result === 'HIT' && c.hitDecision !== 'PROCEED')) return false;
  if (eddTriggered && !eddDone) return false;
  return true;
}

/** True when a check stays in Error after the last allowed retry (ASM-050). */
export function exhausted(check: CheckRow, maxRetries: number): boolean {
  return check.result === 'ERROR' && check.retryCount >= maxRetries;
}
