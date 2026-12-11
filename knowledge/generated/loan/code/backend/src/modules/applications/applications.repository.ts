/**
 * Implements: TC-12, TC-26, LON-F04, LON-F06, LON-F07, LON-F37, ENT-04, ENT-05, ENT-07
 */
import { BaseRepository, type SqlValue } from '../../db/base';
import type { ApplicationStatus } from '../../common/types';
import { toBool } from '../../db/sql';
import {
  APPLICANT_COLUMNS,
  type ApplicantInput,
  type ApplicantRow,
  type ApplicationRow,
  type StatusHistoryRow,
} from './applications.types';

type AppDb = Omit<ApplicationRow, 'adverseFlag'> & { adverseFlag: number };

const toApp = (r: AppDb): ApplicationRow => ({ ...r, adverseFlag: toBool(r.adverseFlag) });

export interface StatusExtras {
  rejectedFromStatus?: ApplicationStatus | null;
  rejectedAt?: string | null;
  rejectReason?: string | null;
  submittedAt?: string | null;
}

export class ApplicationsRepository extends BaseRepository {
  count(): number {
    return this.scalar('SELECT COUNT(*) FROM applications');
  }

  nextSeq(year: number): number {
    return this.scalar('SELECT COALESCE(MAX(app_seq), 0) + 1 FROM applications WHERE app_year = ?', year);
  }

  insertApplication(a: { applicationNo: string; year: number; seq: number; leadId: number | null; ownerId: number }, nowIso: string): number {
    return this.run(
      `INSERT INTO applications (application_no, app_year, app_seq, lead_id, owner_id, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'DRAFT', ?, ?)`,
      a.applicationNo, a.year, a.seq, a.leadId, a.ownerId, nowIso, nowIso,
    ).id;
  }

  insertApplicant(applicationId: number, nowIso: string): void {
    this.run('INSERT INTO applicants (application_id, updated_at) VALUES (?, ?)', applicationId, nowIso);
  }

  findById(id: number): ApplicationRow | undefined {
    const r = this.one<AppDb>('SELECT * FROM applications WHERE id = ?', id);
    return r ? toApp(r) : undefined;
  }

  findApplicant(applicationId: number): ApplicantRow {
    return this.one<ApplicantRow>('SELECT * FROM applicants WHERE application_id = ?', applicationId) as ApplicantRow;
  }

  updateApplicant(applicationId: number, input: ApplicantInput, nowIso: string): void {
    const sets: string[] = [];
    const params: SqlValue[] = [];
    for (const [field, column] of Object.entries(APPLICANT_COLUMNS)) {
      const value = input[field as keyof typeof APPLICANT_COLUMNS];
      if (value !== undefined) {
        sets.push(`${column} = ?`);
        params.push(value);
      }
    }
    sets.push('updated_at = ?');
    params.push(nowIso, applicationId);
    this.run(`UPDATE applicants SET ${sets.join(', ')} WHERE application_id = ?`, ...params);
    this.run('UPDATE applications SET updated_at = ? WHERE id = ?', nowIso, applicationId);
  }

  setStatus(id: number, status: ApplicationStatus, nowIso: string, extras: StatusExtras = {}): void {
    const sets = ['status = ?', 'updated_at = ?'];
    const params: SqlValue[] = [status, nowIso];
    if (extras.rejectedFromStatus !== undefined) { sets.push('rejected_from_status = ?'); params.push(extras.rejectedFromStatus); }
    if (extras.rejectedAt !== undefined) { sets.push('rejected_at = ?'); params.push(extras.rejectedAt); }
    if (extras.rejectReason !== undefined) { sets.push('reject_reason = ?'); params.push(extras.rejectReason); }
    if (extras.submittedAt !== undefined) { sets.push('submitted_at = ?'); params.push(extras.submittedAt); }
    params.push(id);
    this.run(`UPDATE applications SET ${sets.join(', ')} WHERE id = ?`, ...params);
  }

  setAdverse(id: number, flag: boolean): void {
    this.run('UPDATE applications SET adverse_flag = ? WHERE id = ?', flag ? 1 : 0, id);
  }

  setVerification(id: number, result: 'VERIFIED' | 'NOT_VERIFIED' | 'REFER' | null, reason: string | null): void {
    this.run('UPDATE applications SET verification_result = ?, verification_reason = ? WHERE id = ?', result, reason, id);
  }

  setTier(id: number, tier: number | null): void {
    this.run('UPDATE applications SET tier = ? WHERE id = ?', tier, id);
  }

  insertHistory(row: { applicationId: number; from: ApplicationStatus | null; to: ApplicationStatus; actorId: number | null; remarks: string | null }, nowIso: string): void {
    this.run(
      'INSERT INTO status_history (application_id, from_status, to_status, actor_id, remarks, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      row.applicationId, row.from, row.to, row.actorId, row.remarks, nowIso,
    );
  }

  listHistory(applicationId: number): StatusHistoryRow[] {
    return this.all<StatusHistoryRow>(
      `SELECT h.id, h.application_id, h.from_status, h.to_status, h.actor_id, u.full_name AS actor_name, h.remarks, h.created_at
       FROM status_history h LEFT JOIN users u ON u.id = h.actor_id
       WHERE h.application_id = ? ORDER BY h.id ASC`,
      applicationId,
    );
  }

  /** Name of the owner for the detail screen. */
  ownerName(ownerId: number): string {
    const r = this.one<{ fullName: string }>('SELECT full_name FROM users WHERE id = ?', ownerId);
    return r?.fullName ?? '';
  }

  analystId(applicationId: number): number | null {
    const r = this.one<{ analystId: number | null }>('SELECT analyst_id FROM credit_assessments WHERE application_id = ?', applicationId);
    return r?.analystId ?? null;
  }
}
