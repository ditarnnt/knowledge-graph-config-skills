/**
 * Implements: TC-11, LON-F02, LON-F03, ENT-02, ENT-03
 */
export interface LeadRow {
  id: number;
  uploadId: number;
  ownerId: number;
  fullName: string;
  nationalId: string;
  mobilePhone: string;
  employerName: string;
  status: 'NEW' | 'APPLIED';
  applicationId: number | null;
  createdAt: string;
}

/** List item: national ID and phone are masked (LON-NF08). */
export interface LeadView {
  id: number;
  fullName: string;
  nationalId: string;
  mobilePhone: string;
  employerName: string;
  status: 'NEW' | 'APPLIED';
  applicationId: number | null;
  ownerId: number;
  createdAt: string;
}

export interface RejectedRow {
  row: number;
  fullName: string;
  nationalId: string;
  mobilePhone: string;
  employerName: string;
  reason: string;
}

export interface UploadRow {
  id: number;
  fileName: string;
  uploadedBy: number;
  totalRows: number;
  loadedRows: number;
  rejectedRows: number;
  rejectedDetail: string;
  createdAt: string;
}

export interface UploadResult {
  uploadId: number;
  fileName: string;
  totalRows: number;
  loadedRows: number;
  rejectedRows: number;
  rejected: RejectedRow[];
}
