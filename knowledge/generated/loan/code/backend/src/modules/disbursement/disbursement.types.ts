/**
 * Implements: TC-19, LON-F25, LON-F26, ENT-15, ENT-17
 */
export interface DisbursementRow {
  id: number;
  applicationId: number;
  loanAccountNo: string;
  cemtexRef: string;
  cemtexRecord: string;
  amount: number;
  tenorMonths: number;
  disbursedBy: number;
  disbursedAt: string;
}

export interface Requirement {
  code: 'PK_APPROVED' | 'INSURANCE_GENERATED' | 'COP_COMPLETE' | 'OFFER_ACCEPTED';
  label: string;
  met: boolean;
}

export interface CopTickView {
  itemId: number;
  label: string;
  ticked: boolean;
  tickedBy: string | null;
  tickedAt: string | null;
}

export interface DisbursementView {
  requirements: Requirement[];
  allMet: boolean;
  copItems: CopTickView[];
  disbursement: DisbursementRow | null;
}
