/**
 * Implements: TC-17, LON-F21, LON-F23, LON-F24, ENT-12, ENT-13
 */
export type LetterType = 'SKK' | 'PK' | 'INSURANCE';
export type LetterStatus = 'IN_REVIEW' | 'APPROVED' | 'SUPERSEDED' | 'GENERATED';
export type ReviewStep = 'OFFICER' | 'TEAM_LEADER';

export interface LetterRow {
  id: number;
  applicationId: number;
  letterType: LetterType;
  version: number;
  content: string;
  status: LetterStatus;
  generatedAt: string;
}

export interface ReviewRow {
  id: number;
  letterId: number;
  step: ReviewStep;
  decision: 'APPROVE' | 'RETURN';
  remarks: string | null;
  reviewerId: number;
  reviewedAt: string;
}

export interface LetterView extends LetterRow {
  reviews: Array<ReviewRow & { reviewerName: string }>;
  /** Next review step for a letter in review; null when no review is pending. */
  nextStep: ReviewStep | null;
}

export interface LetterData {
  applicationNo: string;
  applicantName: string;
  amount: number;
  tenorMonths: number;
  instalment: number;
  annualRate: number;
  date: string;
}
