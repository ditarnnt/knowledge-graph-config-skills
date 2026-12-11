import { api } from '../../api/client';
import type { DashboardSummary } from '../../api/types';

export const dashboardApi = {
  summary: async () => (await api.get<DashboardSummary>('/dashboard/summary')).data,
};
