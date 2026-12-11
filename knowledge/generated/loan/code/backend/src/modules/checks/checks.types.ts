/**
 * Implements: TC-14, LON-F08, LON-F09, LON-F10, ENT-08
 */
import type { CheckType } from '../../common/types';

export type CheckResult = 'CLEAR' | 'HIT' | 'ERROR';

export interface CheckRow {
  id: number;
  applicationId: number;
  checkType: CheckType;
  result: CheckResult;
  reference: string | null;
  message: string | null;
  retryCount: number;
  checkedAt: string;
  hitDecision: 'PROCEED' | 'REJECT' | null;
  hitReason: string | null;
  decidedBy: number | null;
  decidedAt: string | null;
}

export interface ChecksView {
  adverseFlag: boolean;
  maxRetries: number;
  eddRequired: boolean;
  eddCompleted: boolean;
  canProceed: boolean;
  checks: Array<CheckRow & { retriesLeft: number }>;
}
