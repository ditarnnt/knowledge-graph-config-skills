/**
 * Implements: TC-23, LON-F35, BRL-72, BRL-74, BRL-78, API-58, API-59, SEC-11
 * Search and CSV export. A Sales Officer finds only own applications; national ID and phone are masked.
 */
import { toCsv } from '../../common/csv';
import { Errors } from '../../common/errors';
import { toPageResult } from '../../common/http';
import { maskTail } from '../../common/mask';
import type { AuthUser, PageRequest, PageResult, SortSpec } from '../../common/types';
import type { SearchRepository } from './search.repository';
import type { SearchFilter, SearchRow, SearchView } from './search.types';

export const EXPORT_MAX_ROWS = 5000;

const toView = (r: SearchRow): SearchView => ({ ...r, nationalId: maskTail(r.nationalId), mobilePhone: maskTail(r.mobilePhone) });

export class SearchService {
  constructor(private readonly repo: SearchRepository) {}

  private scoped(filter: SearchFilter, user: AuthUser): SearchFilter {
    if (user.role === 'USER_ADMIN') throw Errors.forbidden();
    return user.role === 'SALES_OFFICER' ? { ...filter, ownerId: user.id } : filter;
  }

  search(filter: SearchFilter, sort: SortSpec, page: PageRequest, user: AuthUser): PageResult<SearchView> {
    const { items, total } = this.repo.search(this.scoped(filter, user), sort, page);
    return toPageResult(items.map(toView), total, page);
  }

  exportCsv(filter: SearchFilter, sort: SortSpec, user: AuthUser): string {
    const rows = this.repo.exportRows(this.scoped(filter, user), sort, EXPORT_MAX_ROWS);
    return toCsv(
      ['application_no', 'applicant', 'national_id', 'mobile_phone', 'status', 'requested_amount', 'owner', 'assignee', 'risk_band', 'tier', 'created_at'],
      rows.map((r) => {
        const v = toView(r);
        return [v.applicationNo, v.applicantName, v.nationalId, v.mobilePhone, v.status, v.requestedAmount, v.ownerName, v.assigneeName, v.riskBand, v.tier, v.createdAt];
      }),
    );
  }
}
