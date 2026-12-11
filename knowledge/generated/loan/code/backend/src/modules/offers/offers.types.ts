/**
 * Implements: TC-18, LON-F22, ENT-14
 */
export interface OfferRow {
  id: number;
  applicationId: number;
  tokenHash: string;
  expiresAt: string;
  usedAt: string | null;
  answer: 'ACCEPT' | 'DECLINE' | null;
  answerReason: string | null;
  createdAt: string;
}

export interface OfferSummary {
  applicationNo: string;
  applicantName: string;
  amount: number;
  tenorMonths: number;
  instalment: number;
  annualRate: number;
  validUntil: string;
}
