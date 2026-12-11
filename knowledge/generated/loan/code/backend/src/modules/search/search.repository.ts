/**
 * Implements: TC-23, TC-26, LON-F35, BRL-72
 * Advanced search: criteria combined with AND, allow-listed sort, LIKE text escaped (SEC-05).
 */
import { BaseRepository, type SqlValue } from '../../db/base';
import { offsetOf } from '../../common/http';
import type { PageRequest, SortSpec } from '../../common/types';
import { likePattern } from '../../db/sql';
import type { SearchFilter, SearchRow } from './search.types';

const SORT_COLUMN: Record<string, string> = {
  createdAt: 'a.created_at',
  applicationNo: 'a.application_no',
  requestedAmount: 'ap.requested_amount',
  status: 'a.status',
};

const FROM = `FROM applications a
  JOIN applicants ap ON ap.application_id = a.id
  JOIN users o ON o.id = a.owner_id
  LEFT JOIN credit_assessments c ON c.application_id = a.id
  LEFT JOIN tasks t ON t.application_id = a.id AND t.status <> 'DONE'
  LEFT JOIN users asg ON asg.id = t.assignee_id`;

export class SearchRepository extends BaseRepository {
  private where(f: SearchFilter): { clause: string; params: SqlValue[] } {
    const w: string[] = [];
    const p: SqlValue[] = [];
    if (f.applicationNo) { w.push("lower(a.application_no) LIKE ? ESCAPE '\\'"); p.push(likePattern(f.applicationNo)); }
    if (f.name) { w.push("lower(ap.full_name) LIKE ? ESCAPE '\\'"); p.push(likePattern(f.name)); }
    if (f.nationalId) { w.push('ap.national_id = ?'); p.push(f.nationalId); }
    if (f.status) { w.push('a.status = ?'); p.push(f.status); }
    if (f.createdFrom) { w.push('a.created_at >= ?'); p.push(`${f.createdFrom}T00:00:00.000Z`); }
    if (f.createdTo) { w.push('a.created_at <= ?'); p.push(`${f.createdTo}T23:59:59.999Z`); }
    if (f.amountMin !== undefined) { w.push('ap.requested_amount >= ?'); p.push(f.amountMin); }
    if (f.amountMax !== undefined) { w.push('ap.requested_amount <= ?'); p.push(f.amountMax); }
    if (f.ownerId !== undefined) { w.push('a.owner_id = ?'); p.push(f.ownerId); }
    if (f.assigneeId !== undefined) { w.push('t.assignee_id = ?'); p.push(f.assigneeId); }
    if (f.riskBand) { w.push('c.risk_band = ?'); p.push(f.riskBand); }
    if (f.tier !== undefined) { w.push('a.tier = ?'); p.push(f.tier); }
    return { clause: w.length ? ` WHERE ${w.join(' AND ')}` : '', params: p };
  }

  search(f: SearchFilter, sort: SortSpec, page: PageRequest): { items: SearchRow[]; total: number } {
    const { clause, params } = this.where(f);
    const total = this.scalar(`SELECT COUNT(DISTINCT a.id) ${FROM}${clause}`, ...params);
    const column = SORT_COLUMN[sort.field] ?? 'a.created_at';
    const dir = sort.direction === 'asc' ? 'ASC' : 'DESC';
    const items = this.all<SearchRow>(this.select(clause, column, dir) + ' LIMIT ? OFFSET ?', ...params, page.pageSize, offsetOf(page));
    return { items, total };
  }

  exportRows(f: SearchFilter, sort: SortSpec, max: number): SearchRow[] {
    const { clause, params } = this.where(f);
    const column = SORT_COLUMN[sort.field] ?? 'a.created_at';
    return this.all<SearchRow>(this.select(clause, column, sort.direction === 'asc' ? 'ASC' : 'DESC') + ' LIMIT ?', ...params, max);
  }

  private select(clause: string, column: string, dir: string): string {
    return `SELECT a.id, a.application_no, ap.full_name AS applicant_name, ap.national_id, ap.mobile_phone, a.status,
                   ap.requested_amount, o.full_name AS owner_name, MAX(asg.full_name) AS assignee_name, c.risk_band, a.tier, a.created_at
            ${FROM}${clause} GROUP BY a.id ORDER BY ${column} ${dir}, a.id DESC`;
  }
}
