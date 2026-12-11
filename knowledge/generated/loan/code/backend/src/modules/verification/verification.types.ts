/**
 * Implements: TC-15, LON-F12, LON-F13, LON-F14, ENT-09
 */
import type { VerificationType } from '../../common/types';

export type VerificationOutcome = 'PASSED' | 'FAILED' | 'INCONCLUSIVE';
export type OverallResult = 'VERIFIED' | 'NOT_VERIFIED' | 'REFER';

export interface VerificationRow {
  id: number;
  applicationId: number;
  verificationType: VerificationType;
  requirement: 'REQUIRED' | 'OPTIONAL';
  result: VerificationOutcome | null;
  note: string | null;
  verifierId: number | null;
  recordedAt: string | null;
}

export interface VerificationView {
  overallResult: OverallResult | null;
  referReason: string | null;
  allRecorded: boolean;
  items: Array<VerificationRow & { verifierName: string | null }>;
}
