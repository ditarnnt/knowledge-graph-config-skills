/**
 * Implements: TC-16, LON-F15, LON-F16, LON-F17, LON-F18, ENT-10
 */
import type { TobCriterion } from './credit.calc';

export interface CreditRow {
  id: number;
  applicationId: number;
  tobResult: 'PASS' | 'FAIL';
  tobDetail: string;
  calculatedLimit: number;
  adjustedLimit: number | null;
  limitAdjustReason: string | null;
  structureAmount: number;
  structureTenor: number;
  instalment: number;
  annualRate: number;
  score: number | null;
  riskBand: 'A' | 'B' | 'C' | 'D' | null;
  scoredAt: string | null;
  scoreAttempts: number;
  paramsSnapshot: string;
  analystId: number | null;
  updatedAt: string;
}

export interface CreditView {
  tob: { result: 'PASS' | 'FAIL'; criteria: TobCriterion[] };
  calculatedLimit: number;
  adjustedLimit: number | null;
  effectiveLimit: number;
  limitAdjustReason: string | null;
  limitRange: { min: number; max: number };
  structure: { amount: number; tenorMonths: number };
  instalment: number;
  annualRate: number;
  score: number | null;
  riskBand: 'A' | 'B' | 'C' | 'D' | null;
  scoreError: boolean;
  tier: number | null;
  canSendToApproval: boolean;
  blockers: string[];
}
