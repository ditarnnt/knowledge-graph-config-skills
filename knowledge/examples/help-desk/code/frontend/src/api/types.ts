/**
 * DTOs returned by the HelpDesk Lite API (mirror backend/src/modules/<module>/<module>.types.ts).
 */
export type Role = 'REQUESTER' | 'AGENT' | 'SUPERVISOR' | 'ADMIN';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TicketStatus = 'NEW' | 'ASSIGNED' | 'IN_PROGRESS' | 'ON_HOLD' | 'RESOLVED' | 'CLOSED' | 'REJECTED' | 'REOPENED';

export const PRIORITIES: Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
export const TICKET_STATUSES: TicketStatus[] = ['NEW', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'RESOLVED', 'CLOSED', 'REJECTED', 'REOPENED'];
export const OPEN_STATUSES: TicketStatus[] = ['ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'REOPENED'];

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface Paged<T> {
  data: T[];
  meta: PageMeta;
}

export interface ErrorDetail {
  field: string;
  issue: string;
}

export interface SessionUser {
  id: number;
  name: string;
  role: Role;
}

export interface LoginResult {
  token: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: SessionUser;
}

export interface User {
  id: number;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface Category {
  id: number;
  code: string;
  name: string;
  description: string | null;
  defaultPriority: Priority;
  slaHours: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Ticket {
  id: number;
  ticketNo: string;
  title: string;
  description: string;
  categoryId: number;
  categoryName: string;
  priority: Priority;
  status: TicketStatus;
  requesterId: number;
  requesterName: string;
  assigneeId: number | null;
  assigneeName: string | null;
  dueAt: string;
  assignedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isOverdue: boolean;
}

export interface AllowedTransition {
  to: TicketStatus;
  requiresRemarks: boolean;
}

export interface TicketDetail extends Ticket {
  allowedTransitions: AllowedTransition[];
  permissions: { canAssign: boolean; canComment: boolean; canUpload: boolean };
}

export interface Comment {
  id: number;
  ticketId: number;
  authorId: number;
  authorName: string;
  authorRole: Role;
  body: string;
  createdAt: string;
}

export interface Attachment {
  id: number;
  ticketId: number;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: number;
  uploadedByName: string;
  createdAt: string;
}

export interface AuditEvent {
  id: number;
  entityType: 'TICKET' | 'CATEGORY' | 'SYSTEM_PARAMETER';
  entityId: string;
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  actorId: number | null;
  actorName: string | null;
  remarks: string | null;
  createdAt: string;
}

export interface SystemParameter {
  key: string;
  value: string;
  valueType: 'BOOLEAN' | 'INTEGER' | 'STRING';
  description: string;
  updatedBy: number | null;
  updatedByName: string | null;
  updatedAt: string;
}

export interface DashboardSummary {
  generatedAt: string;
  totals: { all: number; active: number; overdue: number; unassigned: number };
  byStatus: Array<{ status: TicketStatus; count: number }>;
  byCategory: Array<{ categoryId: number; categoryName: string; total: number; open: number }>;
  agentWorkload: Array<{ agentId: number; agentName: string; openCount: number }>;
}
