import type { Priority } from '../../common/types';

export const TICKET_STATUSES = [
  'NEW',
  'ASSIGNED',
  'IN_PROGRESS',
  'ON_HOLD',
  'RESOLVED',
  'CLOSED',
  'REJECTED',
  'REOPENED',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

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
  /** Computed by the service: still active and past its SLA due date. */
  isOverdue: boolean;
}

/** A transition the CURRENT user may perform (drives the buttons in the UI). */
export interface AllowedTransition {
  to: TicketStatus;
  requiresRemarks: boolean;
}

export interface TicketDetail extends Ticket {
  allowedTransitions: AllowedTransition[];
  permissions: {
    canAssign: boolean;
    canComment: boolean;
    canUpload: boolean;
  };
}

export interface TicketFilter {
  requesterId?: number;
  assigneeId?: number;
  unassigned?: boolean;
  statuses?: readonly TicketStatus[];
  priorities?: readonly Priority[];
  categoryId?: number;
  q?: string;
  /** Active tickets whose due date is before this ISO timestamp. */
  overdueBefore?: string;
  activeStatuses?: readonly TicketStatus[];
}

export const TICKET_SORT_FIELDS = ['createdAt', 'updatedAt', 'dueAt', 'priority', 'status', 'ticketNo', 'title'] as const;
export type TicketSortField = (typeof TICKET_SORT_FIELDS)[number];

export interface NewTicketRecord {
  title: string;
  description: string;
  categoryId: number;
  priority: Priority;
  status: TicketStatus;
  requesterId: number;
  dueAt: string;
  createdAt: string;
}

export interface StatusChange {
  status: TicketStatus;
  updatedAt: string;
  resolvedAt?: string;
  closedAt?: string;
}

export interface AssignmentChange {
  assigneeId: number;
  status: TicketStatus;
  assignedAt: string;
}

export interface AgentWorkload {
  agentId: number;
  agentName: string;
  openCount: number;
  lastAssignedAt: string | null;
}

export interface PullNextResult {
  ticket: TicketDetail | null;
  /** true when the ticket was newly claimed from the unassigned pool by this call. */
  claimed: boolean;
}
