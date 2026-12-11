/**
 * Implements: TC-12, LON-F04, LON-F06, ENT-04, ENT-05, ENT-07
 */
import type { ApplicationStatus } from '../../common/types';

export interface ApplicationRow {
  id: number;
  applicationNo: string;
  appYear: number;
  appSeq: number;
  leadId: number | null;
  ownerId: number;
  product: string;
  requestType: string;
  segment: string;
  status: ApplicationStatus;
  adverseFlag: boolean;
  verificationResult: 'VERIFIED' | 'NOT_VERIFIED' | 'REFER' | null;
  verificationReason: string | null;
  tier: number | null;
  rejectedFromStatus: ApplicationStatus | null;
  rejectedAt: string | null;
  rejectReason: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicantRow {
  id: number;
  applicationId: number;
  fullName: string | null;
  nationalId: string | null;
  dateOfBirth: string | null;
  mobilePhone: string | null;
  email: string | null;
  residentialAddress: string | null;
  npwp: string | null;
  employerName: string | null;
  position: string | null;
  employmentStartDate: string | null;
  monthlyIncome: number | null;
  monthlyObligations: number | null;
  requestedAmount: number | null;
  tenorMonths: number | null;
  purpose: string | null;
  updatedAt: string;
}

/** Editable applicant fields (camelCase -> column name). Fixed product fields are NOT here (BRL-10). */
export const APPLICANT_COLUMNS = {
  fullName: 'full_name',
  nationalId: 'national_id',
  dateOfBirth: 'date_of_birth',
  mobilePhone: 'mobile_phone',
  email: 'email',
  residentialAddress: 'residential_address',
  npwp: 'npwp',
  employerName: 'employer_name',
  position: 'position',
  employmentStartDate: 'employment_start_date',
  monthlyIncome: 'monthly_income',
  monthlyObligations: 'monthly_obligations',
  requestedAmount: 'requested_amount',
  tenorMonths: 'tenor_months',
  purpose: 'purpose',
} as const;
export type ApplicantField = keyof typeof APPLICANT_COLUMNS;
export type ApplicantInput = Partial<Record<ApplicantField, string | number>>;

export interface StatusHistoryRow {
  id: number;
  applicationId: number;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  actorId: number | null;
  actorName: string | null;
  remarks: string | null;
  createdAt: string;
}

export const PURPOSES = ['WORKING_CAPITAL', 'EDUCATION', 'HOME_IMPROVEMENT', 'VEHICLE', 'MEDICAL', 'OTHER'] as const;
