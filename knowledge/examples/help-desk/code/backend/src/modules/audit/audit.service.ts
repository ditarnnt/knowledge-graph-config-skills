/**
 * Audit trail service. Other services call `record(...)` INSIDE their transaction so the
 * business change and its audit row are committed (or rolled back) together.
 */
import { toPageResult } from '../../common/http';
import type { Clock, PageResult } from '../../common/types';
import type { AuditRepository } from './audit.repository';
import type { ListAuditEventsQuery } from './audit.schema';
import type { AuditEntityType, AuditEvent, NewAuditEvent } from './audit.types';

export class AuditService {
  constructor(
    private readonly repo: AuditRepository,
    private readonly now: Clock,
  ) {}

  record(event: NewAuditEvent): void {
    this.repo.insert(event, this.now().toISOString());
  }

  async list(query: ListAuditEventsQuery): Promise<PageResult<AuditEvent>> {
    const page = { page: query.page, pageSize: query.pageSize };
    const { items, total } = this.repo.list(
      { entityType: query.entityType, entityId: query.entityId, action: query.action, actorId: query.actorId },
      page,
      query.sort,
    );
    return toPageResult(items, total, page);
  }

  listForEntity(entityType: AuditEntityType, entityId: string | number): AuditEvent[] {
    return this.repo.listForEntity(entityType, String(entityId));
  }
}
