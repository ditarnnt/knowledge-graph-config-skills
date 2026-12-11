/**
 * Implements: TC-23, TC-26, LON-F36, ENT-24
 * Read-only aggregate queries for RPT-01..RPT-04 plus the snapshot table.
 */
import { BaseRepository } from '../../db/base';
import type { ReportCell, ReportCode, SnapshotRow } from './reports.types';

export class ReportsRepository extends BaseRepository {
  latestSnapshot(code: ReportCode, from: string, to: string): SnapshotRow | undefined {
    return this.one<SnapshotRow>(
      'SELECT * FROM report_snapshots WHERE report_code = ? AND from_date = ? AND to_date = ? ORDER BY id DESC LIMIT 1',
      code, from, to,
    );
  }

  insertSnapshot(s: { code: ReportCode; from: string; to: string; generatedBy: number | null; payload: string }, nowIso: string): void {
    this.run(
      'INSERT INTO report_snapshots (report_code, from_date, to_date, generated_at, generated_by, payload) VALUES (?, ?, ?, ?, ?, ?)',
      s.code, s.from, s.to, nowIso, s.generatedBy, s.payload,
    );
  }

  /** RPT-01: applications created in the range, grouped by status. */
  byStatus(fromIso: string, toIso: string): Array<{ status: string; applications: number; requested: number; structure: number }> {
    return this.all(
      `SELECT a.status, COUNT(*) AS applications, COALESCE(SUM(ap.requested_amount), 0) AS requested,
              COALESCE(SUM(c.structure_amount), 0) AS structure
       FROM applications a JOIN applicants ap ON ap.application_id = a.id
       LEFT JOIN credit_assessments c ON c.application_id = a.id
       WHERE a.created_at >= ? AND a.created_at <= ? GROUP BY a.status ORDER BY a.status`,
      fromIso, toIso,
    );
  }

  /** RPT-03: approvals decided in the range, grouped by tier and approver. */
  approvals(fromIso: string, toIso: string): Array<{ tier: number; approver: string; approved: number; rejected: number; returned: number }> {
    return this.all(
      `SELECT a.tier, u.full_name AS approver,
              SUM(CASE WHEN a.decision = 'APPROVE' THEN 1 ELSE 0 END) AS approved,
              SUM(CASE WHEN a.decision = 'REJECT' THEN 1 ELSE 0 END) AS rejected,
              SUM(CASE WHEN a.decision = 'RETURN' THEN 1 ELSE 0 END) AS returned
       FROM approvals a JOIN users u ON u.id = a.approver_id
       WHERE a.decided_at >= ? AND a.decided_at <= ? GROUP BY a.tier, a.approver_id ORDER BY a.tier, u.full_name`,
      fromIso, toIso,
    );
  }

  disbursedByDay(fromIso: string, toIso: string): Array<{ day: string; disbursed: number; amount: number }> {
    return this.all(
      `SELECT substr(disbursed_at, 1, 10) AS day, COUNT(*) AS disbursed, COALESCE(SUM(amount), 0) AS amount
       FROM disbursements WHERE disbursed_at >= ? AND disbursed_at <= ? GROUP BY day`,
      fromIso, toIso,
    );
  }

  /** Status changes to DECLINED / EXPIRED per day. */
  closedByDay(status: 'DECLINED' | 'EXPIRED', fromIso: string, toIso: string): Array<{ day: string; n: number }> {
    return this.all(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS n FROM status_history
       WHERE to_status = ? AND created_at >= ? AND created_at <= ? GROUP BY day`,
      status, fromIso, toIso,
    );
  }
}

export type { ReportCell };
