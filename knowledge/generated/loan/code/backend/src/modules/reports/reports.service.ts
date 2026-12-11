/**
 * Implements: TC-23, LON-F36, BRL-73, BRL-74, API-60, API-61, API-62
 * Four reports built from live data and stored as snapshots. GET returns the latest snapshot of the range (built
 * on first request); refresh builds a new one; export gives the CSV of the range.
 */
import { toCsv } from '../../common/csv';
import { Errors } from '../../common/errors';
import type { AuthUser, Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { ParametersService } from '../parameters/parameters.service';
import type { TasksRepository } from '../tasks/tasks.repository';
import { workingHoursBetween } from '../tasks/tasks.time';
import type { ReportsRepository } from './reports.repository';
import type { ReportCell, ReportCode, ReportPayload, ReportView, SnapshotRow } from './reports.types';

const isoDate = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

export class ReportsService {
  constructor(
    private readonly repo: ReportsRepository,
    private readonly tasks: TasksRepository,
    private readonly parameters: ParametersService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
    private readonly tzOffsetHours: number,
  ) {}

  private range(from: string, to: string): { fromIso: string; toIso: string } {
    const details = [];
    if (!isoDate(from)) details.push({ field: 'from', issue: 'Use YYYY-MM-DD' });
    if (!isoDate(to)) details.push({ field: 'to', issue: 'Use YYYY-MM-DD' });
    if (details.length === 0 && from > to) details.push({ field: 'from', issue: 'From must not be after to' });
    if (details.length > 0) throw Errors.validation('Invalid date range', details);
    return { fromIso: `${from}T00:00:00.000Z`, toIso: `${to}T23:59:59.999Z` };
  }

  /** Builds the payload of one report for a range (pure read). */
  build(code: ReportCode, from: string, to: string): ReportPayload {
    const { fromIso, toIso } = this.range(from, to);
    switch (code) {
      case 'RPT-01':
        return {
          title: 'Applications by status',
          columns: ['Status', 'Applications', 'Requested amount', 'Structure amount'],
          rows: this.repo.byStatus(fromIso, toIso).map((r) => [r.status, r.applications, r.requested, r.structure]),
        };
      case 'RPT-02':
        return this.turnaround(fromIso, toIso);
      case 'RPT-03':
        return {
          title: 'Approvals by tier and approver',
          columns: ['Tier', 'Approver', 'Approved', 'Rejected', 'Returned'],
          rows: this.repo.approvals(fromIso, toIso).map((r) => [r.tier, r.approver, r.approved, r.rejected, r.returned]),
        };
      case 'RPT-04': {
        const days = new Map<string, { disbursed: number; amount: number; declined: number; expired: number }>();
        const slot = (d: string) => {
          if (!days.has(d)) days.set(d, { disbursed: 0, amount: 0, declined: 0, expired: 0 });
          return days.get(d) as { disbursed: number; amount: number; declined: number; expired: number };
        };
        for (const r of this.repo.disbursedByDay(fromIso, toIso)) { slot(r.day).disbursed = r.disbursed; slot(r.day).amount = r.amount; }
        for (const r of this.repo.closedByDay('DECLINED', fromIso, toIso)) slot(r.day).declined = r.n;
        for (const r of this.repo.closedByDay('EXPIRED', fromIso, toIso)) slot(r.day).expired = r.n;
        return {
          title: 'Disbursement, declined and expired by day',
          columns: ['Date', 'Disbursed', 'Disbursed amount', 'Declined', 'Expired'],
          rows: [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([d, v]) => [d, v.disbursed, v.amount, v.declined, v.expired]),
        };
      }
    }
  }

  private turnaround(fromIso: string, toIso: string): ReportPayload {
    const wt = this.parameters.workTime();
    const groups = new Map<string, { hours: number[]; overdue: number }>();
    for (const t of this.tasks.doneBetween(fromIso, toIso)) {
      const g = groups.get(t.taskType) ?? { hours: [], overdue: 0 };
      g.hours.push(workingHoursBetween(new Date(t.createdAt), new Date(t.doneAt), wt, this.tzOffsetHours));
      if (t.doneAt > t.dueAt) g.overdue += 1;
      groups.set(t.taskType, g);
    }
    const rows: ReportCell[][] = [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([stage, g]) => [
        stage, g.hours.length,
        Math.round((g.hours.reduce((s, h) => s + h, 0) / g.hours.length) * 10) / 10,
        Math.max(...g.hours), g.overdue,
      ]);
    return {
      title: 'Turnaround by stage (working hours)',
      columns: ['Stage', 'Tasks done', 'Average working hours', 'Maximum working hours', 'Overdue'],
      rows,
    };
  }

  private store(code: ReportCode, from: string, to: string, generatedBy: number | null): SnapshotRow {
    const payload = this.build(code, from, to);
    this.repo.insertSnapshot({ code, from, to, generatedBy, payload: JSON.stringify(payload) }, this.now().toISOString());
    return this.repo.latestSnapshot(code, from, to) as SnapshotRow;
  }

  private toView(s: SnapshotRow): ReportView {
    const payload = JSON.parse(s.payload) as ReportPayload;
    return { code: s.reportCode, from: s.fromDate, to: s.toDate, generatedAt: s.generatedAt, ...payload };
  }

  get(code: ReportCode, from: string, to: string, user: AuthUser): ReportView {
    this.range(from, to);
    const existing = this.repo.latestSnapshot(code, from, to);
    return this.toView(existing ?? this.transaction(() => this.store(code, from, to, user.id)));
  }

  refresh(code: ReportCode, from: string, to: string, user: AuthUser): ReportView {
    this.range(from, to);
    return this.toView(this.transaction(() => this.store(code, from, to, user.id)));
  }

  exportCsv(code: ReportCode, from: string, to: string, user: AuthUser): string {
    const view = this.get(code, from, to, user);
    return toCsv(view.columns, view.rows);
  }

  /** Daily job: one fresh snapshot of every report for the last 30 days (ASM-043). */
  snapshotAll(): number {
    const to = this.now().toISOString().slice(0, 10);
    const from = new Date(this.now().getTime() - 29 * 86_400_000).toISOString().slice(0, 10);
    return this.transaction(() => {
      for (const code of ['RPT-01', 'RPT-02', 'RPT-03', 'RPT-04'] as const) this.store(code, from, to, null);
      return 4;
    });
  }
}
