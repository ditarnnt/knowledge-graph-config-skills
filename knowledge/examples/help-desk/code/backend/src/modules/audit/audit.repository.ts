/** SQL for the append-only audit_events table. No business rules here. */
import type { SQLInputValue } from 'node:sqlite';
import { offsetOf } from '../../common/http';
import type { PageRequest, SortSpec } from '../../common/types';
import type { Database } from '../../db/connection';
import type { AuditEvent, AuditEventFilter, AuditSortField, NewAuditEvent } from './audit.types';

interface AuditEventRow {
  id: number;
  entity_type: AuditEvent['entityType'];
  entity_id: string;
  action: AuditEvent['action'];
  from_status: string | null;
  to_status: string | null;
  actor_id: number | null;
  actor_name: string | null;
  remarks: string | null;
  created_at: string;
}

const SELECT_EVENTS = `
  SELECT a.id, a.entity_type, a.entity_id, a.action, a.from_status, a.to_status,
         a.actor_id, u.full_name AS actor_name, a.remarks, a.created_at
    FROM audit_events a
    LEFT JOIN users u ON u.id = a.actor_id`;

const SORT_COLUMNS: Record<AuditSortField, string> = { createdAt: 'a.created_at' };

const toAuditEvent = (r: AuditEventRow): AuditEvent => ({
  id: r.id,
  entityType: r.entity_type,
  entityId: r.entity_id,
  action: r.action,
  fromStatus: r.from_status,
  toStatus: r.to_status,
  actorId: r.actor_id,
  actorName: r.actor_name,
  remarks: r.remarks,
  createdAt: r.created_at,
});

export class AuditRepository {
  constructor(private readonly db: Database) {}

  insert(event: NewAuditEvent, createdAt: string): number {
    const result = this.db
      .prepare(
        `INSERT INTO audit_events (entity_type, entity_id, action, from_status, to_status, actor_id, remarks, created_at)
         VALUES (:entityType, :entityId, :action, :fromStatus, :toStatus, :actorId, :remarks, :createdAt)`,
      )
      .run({
        entityType: event.entityType,
        entityId: String(event.entityId),
        action: event.action,
        fromStatus: event.fromStatus ?? null,
        toStatus: event.toStatus ?? null,
        actorId: event.actorId,
        remarks: event.remarks ?? null,
        createdAt,
      });
    return Number(result.lastInsertRowid);
  }

  list(filter: AuditEventFilter, page: PageRequest, sort: SortSpec<AuditSortField>): { items: AuditEvent[]; total: number } {
    const where: string[] = [];
    const params: Record<string, SQLInputValue> = {};
    if (filter.entityType) {
      where.push('a.entity_type = :entityType');
      params.entityType = filter.entityType;
    }
    if (filter.entityId) {
      where.push('a.entity_id = :entityId');
      params.entityId = filter.entityId;
    }
    if (filter.action) {
      where.push('a.action = :action');
      params.action = filter.action;
    }
    if (filter.actorId) {
      where.push('a.actor_id = :actorId');
      params.actorId = filter.actorId;
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const orderSql = `ORDER BY ${SORT_COLUMNS[sort.field]} ${sort.direction === 'desc' ? 'DESC' : 'ASC'}, a.id ${sort.direction === 'desc' ? 'DESC' : 'ASC'}`;

    const total = (this.db.prepare(`SELECT COUNT(*) AS total FROM audit_events a ${whereSql}`).get(params) as { total: number }).total;
    const rows = this.db
      .prepare(`${SELECT_EVENTS} ${whereSql} ${orderSql} LIMIT :limit OFFSET :offset`)
      .all({ ...params, limit: page.pageSize, offset: offsetOf(page) }) as unknown as AuditEventRow[];
    return { items: rows.map(toAuditEvent), total };
  }

  listForEntity(entityType: AuditEvent['entityType'], entityId: string): AuditEvent[] {
    const rows = this.db
      .prepare(`${SELECT_EVENTS} WHERE a.entity_type = :entityType AND a.entity_id = :entityId ORDER BY a.created_at ASC, a.id ASC`)
      .all({ entityType, entityId }) as unknown as AuditEventRow[];
    return rows.map(toAuditEvent);
  }
}
