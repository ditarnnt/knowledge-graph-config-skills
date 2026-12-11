/**
 * Implements: TC-23, LON-F36, ENT-24
 */
export const REPORT_CODES = ['RPT-01', 'RPT-02', 'RPT-03', 'RPT-04'] as const;
export type ReportCode = (typeof REPORT_CODES)[number];

export type ReportCell = string | number | null;

export interface ReportPayload {
  title: string;
  columns: string[];
  rows: ReportCell[][];
}

export interface SnapshotRow {
  id: number;
  reportCode: ReportCode;
  fromDate: string;
  toDate: string;
  generatedAt: string;
  generatedBy: number | null;
  payload: string;
}

export interface ReportView extends ReportPayload {
  code: ReportCode;
  from: string;
  to: string;
  generatedAt: string;
}
