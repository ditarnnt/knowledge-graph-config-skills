/** Implements: TC-03, API-48, API-49, API-50, LON-F32, LON-F33 */
import { api, type Query } from '../../api/client';
import type { Task } from '../../api/types';

export const tasksApi = {
  list: (query: Query) => api.get<Task[]>('/tasks', query),
  next: () => api.post<Task | { message: string }>('/tasks/next'),
  reassign: (id: number, assigneeId: number, reason: string) => api.post<unknown>(`/tasks/${id}/reassign`, { assigneeId, reason }),
};
