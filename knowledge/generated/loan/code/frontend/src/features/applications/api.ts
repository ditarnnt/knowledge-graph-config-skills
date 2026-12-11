/**
 * Implements: TC-02, TC-03, API-10, API-11, API-12, API-13, API-14, API-15, API-16, API-17, API-18, API-19,
 * API-20, API-21, API-22, API-23, API-24, API-25, API-44
 */
import { api, type Query } from '../../api/client';
import type {
  Applicant, ApplicationDetail, AuditEvent, ChecksView, CheckType, DocumentItem, Notification, StatusHistory,
} from '../../api/types';

export const applicationsApi = {
  create: () => api.post<ApplicationDetail>('/applications'),
  detail: (id: number) => api.get<ApplicationDetail>(`/applications/${id}`),
  save: (id: number, body: Partial<Applicant>) => api.put<ApplicationDetail>(`/applications/${id}`, body),
  submit: (id: number) => api.post<ApplicationDetail>(`/applications/${id}/submit`),
  review: (id: number, decision: 'FORWARD' | 'RETURN', reason?: string) => api.post<unknown>(`/applications/${id}/review`, { decision, reason }),
  history: (id: number) => api.get<StatusHistory[]>(`/applications/${id}/history`),
  audit: (id: number, query: Query) => api.get<AuditEvent[]>(`/applications/${id}/audit`, query),
  notifications: (id: number) => api.get<Notification[]>(`/applications/${id}/notifications`),
  documents: (id: number) => api.get<DocumentItem[]>(`/applications/${id}/documents`),
  uploadDocument: (id: number, docType: string, file: File) => api.upload<DocumentItem>(`/applications/${id}/documents`, file, { docType }),
  downloadDocument: (id: number, docId: number, name: string) => api.download(`/applications/${id}/documents/${docId}/download`, undefined, name),
  checks: (id: number) => api.get<ChecksView>(`/applications/${id}/checks`),
  retryCheck: (id: number, type: CheckType) => api.post<ChecksView>(`/applications/${id}/checks/${type}/retry`),
  decideHit: (id: number, type: CheckType, decision: 'PROCEED' | 'REJECT', reason: string) =>
    api.post<unknown>(`/applications/${id}/checks/${type}/decision`, { decision, reason }),
  rejectAtCheck: (id: number, reason: string) => api.post<unknown>(`/applications/${id}/reject`, { reason }),
  uploadEdd: (id: number, file: File) => api.upload<DocumentItem>(`/applications/${id}/edd/documents`, file),
  completeEdd: (id: number, note: string) => api.post<unknown>(`/applications/${id}/edd/complete`, { note }),
};
