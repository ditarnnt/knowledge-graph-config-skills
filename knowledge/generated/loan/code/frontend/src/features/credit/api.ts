/**
 * Implements: TC-04, API-26, API-27, API-28, API-29, API-30, API-31, API-32, API-33, API-34, API-35, API-36,
 * LON-F12, LON-F13, LON-F14, LON-F15, LON-F16, LON-F17, LON-F18, LON-F19, LON-F20
 */
import { api } from '../../api/client';
import type { CreditView, VerificationResult, VerificationType, VerificationView } from '../../api/types';

export const verificationApi = {
  get: (id: number) => api.get<VerificationView>(`/applications/${id}/verification`),
  record: (id: number, type: VerificationType, result: VerificationResult, note: string) =>
    api.put<unknown>(`/applications/${id}/verification/${type}`, { result, note }),
  addOptional: (id: number, type: VerificationType) => api.post<unknown>(`/applications/${id}/verification/optional`, { type }),
  finalise: (id: number, result: 'VERIFIED' | 'NOT_VERIFIED', reason: string) =>
    api.post<unknown>(`/applications/${id}/verification/finalise`, { result, reason }),
};

export const creditApi = {
  get: (id: number) => api.get<CreditView>(`/applications/${id}/credit`),
  retryScore: (id: number) => api.post<unknown>(`/applications/${id}/credit/score/retry`),
  adjustLimit: (id: number, limit: number, reason: string) => api.post<unknown>(`/applications/${id}/credit/limit`, { limit, reason }),
  adjustStructure: (id: number, amount: number, tenor: number, reason: string) =>
    api.post<unknown>(`/applications/${id}/credit/structure`, { amount, tenor, reason }),
  sendToApproval: (id: number) => api.post<unknown>(`/applications/${id}/credit/send-to-approval`),
  reject: (id: number, reason: string) => api.post<unknown>(`/applications/${id}/credit/reject`, { reason }),
};

export const approvalApi = {
  decide: (id: number, decision: 'APPROVE' | 'REJECT' | 'RETURN', note: string) =>
    api.post<unknown>(`/applications/${id}/approval/decision`, { decision, note }),
};
