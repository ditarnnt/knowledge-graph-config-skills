/**
 * Implements: TC-13, LON-F05, ENT-06
 */
export const DOC_TYPES = ['KTP', 'NPWP', 'EMPLOYMENT_LETTER', 'PAYSLIP', 'BANK_STATEMENT', 'EDD'] as const;
export type DocType = (typeof DOC_TYPES)[number];

export interface DocumentRow {
  id: number;
  applicationId: number;
  docType: DocType;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: number;
  isCurrent: boolean;
  createdAt: string;
}

/** API view: the stored (random) file name is never exposed. */
export interface DocumentView {
  id: number;
  docType: DocType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  isCurrent: boolean;
  uploadedBy: number;
  createdAt: string;
}
