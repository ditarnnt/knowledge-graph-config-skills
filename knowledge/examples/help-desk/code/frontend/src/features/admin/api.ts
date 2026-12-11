/** Admin / reference-data endpoints: categories, system parameters, users. */
import { api, type Query } from '../../api/client';
import type { Category, Paged, Priority, SystemParameter, User } from '../../api/types';

export interface CategoryInput {
  code?: string;
  name: string;
  description?: string | null;
  defaultPriority: Priority;
  slaHours: number;
  isActive?: boolean;
}

export const adminApi = {
  categories: async (includeInactive = false) => (await api.get<Category[]>('/categories', { includeInactive })).data,
  createCategory: async (input: CategoryInput) => (await api.post<Category>('/categories', input)).data,
  updateCategory: async (id: number, changes: Partial<CategoryInput>) => (await api.patch<Category>(`/categories/${id}`, changes)).data,
  deleteCategory: (id: number) => api.delete(`/categories/${id}`),
  parameters: async () => (await api.get<SystemParameter[]>('/system-parameters')).data,
  updateParameter: async (key: string, value: string | number | boolean) => (await api.put<SystemParameter>(`/system-parameters/${key}`, { value })).data,
  async users(query: Query): Promise<Paged<User>> {
    const res = await api.get<User[]>('/users', query);
    return { data: res.data, meta: res.meta! };
  },
};
