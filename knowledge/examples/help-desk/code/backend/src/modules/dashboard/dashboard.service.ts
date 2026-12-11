/** Supervisor dashboard: counts by status / category, SLA breaches and agent workload. */
import type { Clock } from '../../common/types';
import type { TicketsRepository } from '../tickets/tickets.repository';
import { TICKET_STATUSES } from '../tickets/tickets.types';
import { ACTIVE_STATUSES, OPEN_STATUSES } from '../tickets/tickets.workflow';
import type { DashboardRepository } from './dashboard.repository';
import type { DashboardSummary } from './dashboard.types';

export class DashboardService {
  constructor(
    private readonly repo: DashboardRepository,
    private readonly tickets: TicketsRepository,
    private readonly now: Clock,
  ) {}

  async summary(): Promise<DashboardSummary> {
    const nowIso = this.now().toISOString();
    const counts = new Map(this.repo.countByStatus().map((r) => [r.status, r.count]));
    // Always return every status (zero-filled) in workflow order so charts are stable.
    const byStatus = TICKET_STATUSES.map((status) => ({ status, count: counts.get(status) ?? 0 }));
    const all = byStatus.reduce((sum, s) => sum + s.count, 0);
    const active = byStatus.filter((s) => ACTIVE_STATUSES.includes(s.status)).reduce((sum, s) => sum + s.count, 0);

    return {
      generatedAt: nowIso,
      totals: {
        all,
        active,
        overdue: this.repo.countOverdue(nowIso, ACTIVE_STATUSES),
        unassigned: this.repo.countUnassigned(['NEW']),
      },
      byStatus,
      byCategory: this.repo.countByCategory(ACTIVE_STATUSES),
      agentWorkload: this.tickets
        .workloadsByRole('AGENT', OPEN_STATUSES)
        .map(({ agentId, agentName, openCount }) => ({ agentId, agentName, openCount })),
    };
  }
}
