/** Implements: TC-04, TC-05, API-37, API-38, API-39, API-40, LON-F21, LON-F22, LON-F23, LON-F24 */
import { api } from '../../api/client';
import type { Letter, OfferSummary } from '../../api/types';

export const lettersApi = {
  list: (applicationId: number) => api.get<Letter[]>(`/applications/${applicationId}/letters`),
  review: (letterId: number, decision: 'APPROVE' | 'RETURN', remarks: string) =>
    api.post<unknown>(`/letters/${letterId}/review`, { decision, remarks }),
};

export const offerApi = {
  summary: (token: string) => api.get<OfferSummary>(`/offers/${encodeURIComponent(token)}`),
  answer: (token: string, answer: 'ACCEPT' | 'DECLINE', reason?: string) =>
    api.post<unknown>(`/offers/${encodeURIComponent(token)}/answer`, { answer, reason }),
};
