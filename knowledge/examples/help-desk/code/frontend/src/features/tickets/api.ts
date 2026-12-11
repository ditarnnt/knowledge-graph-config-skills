/** Ticket endpoints (one function per API call; components never build URLs themselves). */
import { api, type Query } from '../../api/client';
import type { Attachment, AuditEvent, Comment, Paged, Priority, Ticket, TicketDetail, TicketStatus } from '../../api/types';

export interface TicketQuery extends Query {
  page?: number;
  pageSize?: number;
  sort?: string;
  q?: string;
  status?: string;
  priority?: string;
  categoryId?: number;
  assigneeId?: number;
  unassigned?: boolean;
  overdue?: boolean;
}

export interface NewTicketInput {
  title: string;
  description: string;
  categoryId: number;
  priority?: Priority;
}

export const ticketsApi = {
  async list(query: TicketQuery): Promise<Paged<Ticket>> {
    const res = await api.get<Ticket[]>('/tickets', query);
    return { data: res.data, meta: res.meta! };
  },
  get: async (id: number) => (await api.get<TicketDetail>(`/tickets/${id}`)).data,
  create: async (input: NewTicketInput) => (await api.post<TicketDetail>('/tickets', input)).data,
  transition: async (id: number, toStatus: TicketStatus, remarks?: string) =>
    (await api.post<TicketDetail>(`/tickets/${id}/transitions`, { toStatus, remarks: remarks || undefined })).data,
  assign: async (id: number, assigneeId: number, remarks?: string) =>
    (await api.post<TicketDetail>(`/tickets/${id}/assign`, { assigneeId, remarks: remarks || undefined })).data,
  pullNext: async () => (await api.post<{ ticket: TicketDetail | null; claimed: boolean }>('/tickets/next')).data,
  history: async (id: number) => (await api.get<AuditEvent[]>(`/tickets/${id}/history`)).data,
  comments: async (id: number) => (await api.get<Comment[]>(`/tickets/${id}/comments`)).data,
  addComment: async (id: number, body: string) => (await api.post<Comment>(`/tickets/${id}/comments`, { body })).data,
  attachments: async (id: number) => (await api.get<Attachment[]>(`/tickets/${id}/attachments`)).data,
  upload: async (id: number, file: File) => (await api.upload<Attachment>(`/tickets/${id}/attachments`, file)).data,
  downloadAttachment: (ticketId: number, attachment: Attachment) =>
    api.download(`/tickets/${ticketId}/attachments/${attachment.id}/download`, undefined, attachment.originalName),
  exportCsv: (query: TicketQuery) => api.download('/tickets/export', { ...query, page: undefined, pageSize: undefined }, 'tickets.csv'),
};
