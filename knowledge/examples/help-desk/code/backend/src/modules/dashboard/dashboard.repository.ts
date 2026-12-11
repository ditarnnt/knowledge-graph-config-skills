/** Aggregate (read-only) queries for the supervisor dashboard. */
import type { Database } from '../../db/connection';
import { inList } from '../../db/sql';
import type { TicketStatus } from '../tickets/tickets.types';
import type { CategoryCount } from './dashboard.types';

export class DashboardRepository {
  constructor(private readonly db: Database) {}

  countByStatus(): Array<{ status: TicketStatus; count: number }> {
    return this.db
      .prepare('SELECT status, COUNT(*) AS count FROM tickets GROUP BY status')
      .all() as unknown as Array<{ status: TicketStatus; count: number }>;
  }

  countByCategory(activeStatuses: readonly TicketStatus[]): CategoryCount[] {
    const list = inList('status', activeStatuses);
    const rows = this.db
      .prepare(
        `SELECT c.id AS category_id, c.name AS category_name,
                COUNT(t.id) AS total,
                COALESCE(SUM(CASE WHEN t.status IN (${list.sql}) THEN 1 ELSE 0 END), 0) AS open
           FROM categories c
           LEFT JOIN tickets t ON t.category_id = c.id
          GROUP BY c.id, c.name
          ORDER BY total DESC, c.name ASC`,
      )
      .all({ ...list.params }) as unknown as Array<{ category_id: number; category_name: string; total: number; open: number }>;
    return rows.map((r) => ({ categoryId: r.category_id, categoryName: r.category_name, total: r.total, open: Number(r.open) }));
  }

  countOverdue(nowIso: string, activeStatuses: readonly TicketStatus[]): number {
    const list = inList('status', activeStatuses);
    return (
      this.db
        .prepare(`SELECT COUNT(*) AS total FROM tickets WHERE due_at < :now AND status IN (${list.sql})`)
        .get({ now: nowIso, ...list.params }) as { total: number }
    ).total;
  }

  countUnassigned(statuses: readonly TicketStatus[]): number {
    const list = inList('status', statuses);
    return (
      this.db
        .prepare(`SELECT COUNT(*) AS total FROM tickets WHERE assignee_id IS NULL AND status IN (${list.sql})`)
        .get({ ...list.params }) as { total: number }
    ).total;
  }
}
