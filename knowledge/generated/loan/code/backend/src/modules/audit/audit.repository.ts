/**
 * Implements: TC-24, LON-F38, ENT-23, BRL-76
 * Append-only: there is no update or delete method (SEC-08).
 */
import { BaseRepository, type SqlValue } from '../../db/base';
import type { PageRequest } from '../../common/types';
import { offsetOf } from '../../common/http';
import type { AuditEvent, AuditFilter, NewAuditEvent } from './audit.types';

const SELECT = `SELECT a.id, a.entity_type, a.entity_id, a.application_id, a.action, a.actor_id,
                       u.full_name AS actor_name, a.changes, a.remarks, a.created_at
                FROM audit_events a LEFT JOIN users u ON u.id = a.actor_id`;

export class AuditRepository extends BaseRepository {
  insert(event: NewAuditEvent, createdAt: string): void {
    this.run(
      `INSERT INTO audit_events (entity_type, entity_id, application_id, action, actor_id, changes, remarks, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      event.entityType,
      String(event.entityId),
      event.applicationId ?? null,
      event.action,
      event.actorId ?? null,
      event.changes ?? null,
      event.remarks ?? null,
      createdAt,
    );
  }

  list(filter: AuditFilter, page: PageRequest): { items: AuditEvent[]; total: number } {
    const where: string[] = [];
    const params: SqlValue[] = [];
    if (filter.entityType) { where.push('a.entity_type = ?'); params.push(filter.entityType); }
    if (filter.action) { where.push('a.action = ?'); params.push(filter.action); }
    if (filter.actorId !== undefined) { where.push('a.actor_id = ?'); params.push(filter.actorId); }
    if (filter.applicationId !== undefined) { where.push('a.application_id = ?'); params.push(filter.applicationId); }
    if (filter.from) { where.push('a.created_at >= ?'); params.push(filter.from); }
    if (filter.to) { where.push('a.created_at <= ?'); params.push(filter.to); }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
    const total = this.scalar(`SELECT COUNT(*) FROM audit_events a${clause}`, ...params);
    const items = this.all<AuditEvent>(
      `${SELECT}${clause} ORDER BY a.id DESC LIMIT ? OFFSET ?`,
      ...params,
      page.pageSize,
      offsetOf(page),
    );
    return { items, total };
  }
}
