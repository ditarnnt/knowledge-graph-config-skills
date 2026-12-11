/**
 * Implements: TC-11, TC-26, LON-F02, LON-F03, BRL-08, ENT-02, ENT-03
 */
import { BaseRepository, type SqlValue } from '../../db/base';
import { offsetOf } from '../../common/http';
import type { PageRequest } from '../../common/types';
import { likePattern } from '../../db/sql';
import type { LeadRow, UploadRow } from './leads.types';

export class LeadsRepository extends BaseRepository {
  insertUpload(u: { fileName: string; uploadedBy: number; totalRows: number; loadedRows: number; rejectedRows: number; rejectedDetail: string }, nowIso: string): number {
    return this.run(
      `INSERT INTO lead_uploads (file_name, uploaded_by, total_rows, loaded_rows, rejected_rows, rejected_detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      u.fileName, u.uploadedBy, u.totalRows, u.loadedRows, u.rejectedRows, u.rejectedDetail, nowIso,
    ).id;
  }

  findUpload(id: number): UploadRow | undefined {
    return this.one<UploadRow>('SELECT * FROM lead_uploads WHERE id = ?', id);
  }

  insertLead(l: { uploadId: number; ownerId: number; fullName: string; nationalId: string; mobilePhone: string; employerName: string }, nowIso: string): number {
    return this.run(
      `INSERT INTO leads (upload_id, owner_id, full_name, national_id, mobile_phone, employer_name, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'NEW', ?)`,
      l.uploadId, l.ownerId, l.fullName, l.nationalId, l.mobilePhone, l.employerName, nowIso,
    ).id;
  }

  /** True when an open lead (status NEW) with this national ID exists (BRL-07). */
  existsOpenByNationalId(nationalId: string): boolean {
    return this.scalar("SELECT COUNT(*) FROM leads WHERE national_id = ? AND status = 'NEW'", nationalId) > 0;
  }

  findById(id: number): LeadRow | undefined {
    return this.one<LeadRow>('SELECT * FROM leads WHERE id = ?', id);
  }

  markApplied(id: number, applicationId: number): void {
    this.run("UPDATE leads SET status = 'APPLIED', application_id = ? WHERE id = ?", applicationId, id);
  }

  list(filter: { ownerId?: number; q?: string; status?: string }, page: PageRequest): { items: LeadRow[]; total: number } {
    const where: string[] = [];
    const params: SqlValue[] = [];
    if (filter.ownerId !== undefined) { where.push('owner_id = ?'); params.push(filter.ownerId); }
    if (filter.status) { where.push('status = ?'); params.push(filter.status); }
    if (filter.q) {
      where.push("(lower(full_name) LIKE ? ESCAPE '\\' OR national_id LIKE ? ESCAPE '\\')");
      params.push(likePattern(filter.q), likePattern(filter.q));
    }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
    const total = this.scalar(`SELECT COUNT(*) FROM leads${clause}`, ...params);
    const items = this.all<LeadRow>(`SELECT * FROM leads${clause} ORDER BY id DESC LIMIT ? OFFSET ?`, ...params, page.pageSize, offsetOf(page));
    return { items, total };
  }
}
