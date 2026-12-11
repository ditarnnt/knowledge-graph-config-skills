/** Implements: TC-05, API-41, API-42, API-43, API-45, API-46, API-47, LON-F25, LON-F26, LON-F27, LON-F28, LON-F29 */
import { api } from '../../api/client';
import type { DisbursementView, Simulation } from '../../api/types';

export const disbursementApi = {
  get: (id: number) => api.get<DisbursementView>(`/applications/${id}/disbursement`),
  tick: (id: number, itemId: number) => api.put<unknown>(`/applications/${id}/disbursement/cop/${itemId}`),
  disburse: (id: number) => api.post<unknown>(`/applications/${id}/disbursement`),
};

export const simulationApi = {
  run: (amount: number, tenor: number) => api.get<Simulation>('/simulation', { amount, tenor }),
};

export const recontestApi = {
  start: (id: number, reason: string) => api.post<unknown>(`/applications/${id}/recontest`, { reason }),
  decide: (id: number, outcome: 'ACCEPT' | 'DECLINE', note: string) =>
    api.post<unknown>(`/applications/${id}/recontest/decision`, { outcome, note }),
};
