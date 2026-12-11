import { api, type Query } from '../../api/client';
import type { AuditEvent, Paged } from '../../api/types';

export const auditApi = {
  async list(query: Query): Promise<Paged<AuditEvent>> {
    const res = await api.get<AuditEvent[]>('/audit-events', query);
    return { data: res.data, meta: res.meta! };
  },
};
