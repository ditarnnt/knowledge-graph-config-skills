/**
 * Implements: TC-20, LON-F29, ENT-19
 */
export interface RecontestRow {
  id: number;
  applicationId: number;
  reason: string;
  fromStatus: string;
  startedBy: number;
  startedAt: string;
  outcome: 'ACCEPTED' | 'DECLINED' | null;
  outcomeNote: string | null;
  decidedBy: number | null;
  decidedAt: string | null;
}
