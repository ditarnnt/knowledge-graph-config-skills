/**
 * Implements: TC-16, LON-F20, ENT-11
 */
export interface ApprovalRow {
  id: number;
  applicationId: number;
  tier: number;
  decision: 'APPROVE' | 'REJECT' | 'RETURN';
  note: string | null;
  approverId: number;
  decidedAt: string;
}

export interface ApprovalResult {
  applicationId: number;
  decision: 'APPROVE' | 'REJECT' | 'RETURN';
  status: string;
}
