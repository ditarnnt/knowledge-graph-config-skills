/**
 * Implements: TC-23, LON-F35
 */
export interface SearchRow {
  id: number;
  applicationNo: string;
  applicantName: string | null;
  nationalId: string | null;
  mobilePhone: string | null;
  status: string;
  requestedAmount: number | null;
  ownerName: string;
  assigneeName: string | null;
  riskBand: string | null;
  tier: number | null;
  createdAt: string;
}

export interface SearchView extends Omit<SearchRow, 'nationalId' | 'mobilePhone'> {
  /** Masked (last 4 characters, SEC-11). */
  nationalId: string;
  mobilePhone: string;
}

export interface SearchFilter {
  applicationNo?: string;
  name?: string;
  nationalId?: string;
  status?: string;
  createdFrom?: string;
  createdTo?: string;
  amountMin?: number;
  amountMax?: number;
  ownerId?: number;
  assigneeId?: number;
  riskBand?: string;
  tier?: number;
}
