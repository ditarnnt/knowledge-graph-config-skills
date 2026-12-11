/**
 * Implements: TC-24, LON-F38, BRL-76, BRL-77, SEC-08
 * Audit trail service. Other services call `record(...)` INSIDE their transaction so the business change
 * and its audit row are committed (or rolled back) together (DEC-012).
 */
import { toPageResult } from '../../common/http';
import type { Clock, PageRequest, PageResult } from '../../common/types';
import type { AuditRepository } from './audit.repository';
import type { AuditEvent, AuditFilter, NewAuditEvent } from './audit.types';

export class AuditService {
  constructor(
    private readonly repo: AuditRepository,
    private readonly now: Clock,
  ) {}

  record(event: NewAuditEvent): void {
    this.repo.insert(event, this.now().toISOString());
  }

  list(filter: AuditFilter, page: PageRequest): PageResult<AuditEvent> {
    const { items, total } = this.repo.list(filter, page);
    return toPageResult(items, total, page);
  }
}
