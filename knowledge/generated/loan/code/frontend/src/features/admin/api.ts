/**
 * Implements: TC-06, API-04, API-05, API-51, API-52, API-53, API-54, API-55, API-56, API-57, API-58, API-59,
 * API-60, API-61, API-62, API-63, API-64, LON-F30, LON-F31, LON-F34, LON-F35, LON-F36, LON-F38
 */
import { api, type Query } from '../../api/client';
import type {
  AuditEvent, CopItem, ParameterItem, ReportData, Role, SearchRow, StrategyRow, UserRow,
} from '../../api/types';

export const parametersApi = {
  list: () => api.get<ParameterItem[]>('/parameters'),
  update: (key: string, value: string | number) => api.put<ParameterItem>(`/parameters/${key}`, { value }),
  strategy: () => api.get<StrategyRow[]>('/settings/verification-strategy'),
  setStrategy: (type: string, requirement: StrategyRow['requirement']) =>
    api.put<unknown>(`/settings/verification-strategy/${type}`, { requirement }),
  copItems: () => api.get<CopItem[]>('/settings/cop-items'),
  addCop: (label: string) => api.post<CopItem>('/settings/cop-items', { label }),
  updateCop: (id: number, body: Partial<Pick<CopItem, 'label' | 'sortOrder' | 'isActive'>>) => api.patch<CopItem>(`/settings/cop-items/${id}`, body),
  runDailyJob: () => api.post<{ expiredOffers: number; snapshots: number }>('/admin/jobs/daily'),
};

export const usersApi = {
  list: (query: Query) => api.get<UserRow[]>('/users', query),
  update: (id: number, body: { role?: Role; approverTier?: number | null; isActive?: boolean }) => api.patch<UserRow>(`/users/${id}`, body),
};

export const searchApi = {
  search: (query: Query) => api.get<SearchRow[]>('/applications', query),
  exportCsv: (query: Query) => api.download('/applications/export', query, 'applications.csv'),
};

export const reportsApi = {
  get: (code: string, from: string, to: string) => api.get<ReportData>(`/reports/${code}`, { from, to }),
  refresh: (code: string, from: string, to: string) => api.post<ReportData>(`/reports/${code}/refresh`, { from, to }),
  exportCsv: (code: string, from: string, to: string) => api.download(`/reports/${code}/export`, { from, to }, `${code}.csv`),
};

export const auditApi = {
  list: (query: Query) => api.get<AuditEvent[]>('/audit-events', query),
};
