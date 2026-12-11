import type { TicketStatus } from '../tickets/tickets.types';

export interface StatusCount {
  status: TicketStatus;
  count: number;
}

export interface CategoryCount {
  categoryId: number;
  categoryName: string;
  total: number;
  open: number;
}

export interface AgentLoad {
  agentId: number;
  agentName: string;
  openCount: number;
}

export interface DashboardSummary {
  generatedAt: string;
  totals: { all: number; active: number; overdue: number; unassigned: number };
  byStatus: StatusCount[];
  byCategory: CategoryCount[];
  agentWorkload: AgentLoad[];
}
