/** Implements: TC-02, API-06, API-07, API-08, API-09, LON-F02, LON-F03 */
import { api, type Query } from '../../api/client';
import type { Lead, UploadResult } from '../../api/types';

export const leadsApi = {
  list: (query: Query) => api.get<Lead[]>('/leads', query),
  upload: (file: File) => api.upload<UploadResult>('/leads/upload', file),
  rejectedCsv: (uploadId: number) => api.download(`/lead-uploads/${uploadId}/rejected.csv`, undefined, `rejected_${uploadId}.csv`),
  startApplication: (leadId: number) => api.post<{ applicationId: number; applicationNo: string }>(`/leads/${leadId}/start-application`),
};
