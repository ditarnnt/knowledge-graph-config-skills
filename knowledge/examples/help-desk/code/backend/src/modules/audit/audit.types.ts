export const AUDIT_ENTITY_TYPES = ['TICKET', 'CATEGORY', 'SYSTEM_PARAMETER'] as const;
export type AuditEntityType = (typeof AUDIT_ENTITY_TYPES)[number];

/** Allowed values of audit_events.action. */
export const AuditActions = {
  CREATED: 'CREATED',
  UPDATED: 'UPDATED',
  DELETED: 'DELETED',
  STATUS_CHANGED: 'STATUS_CHANGED',
  ASSIGNED: 'ASSIGNED',
  AUTO_ASSIGNED: 'AUTO_ASSIGNED',
  REASSIGNED: 'REASSIGNED',
  COMMENT_ADDED: 'COMMENT_ADDED',
  ATTACHMENT_ADDED: 'ATTACHMENT_ADDED',
} as const;
export type AuditAction = (typeof AuditActions)[keyof typeof AuditActions];
export const AUDIT_ACTIONS = Object.values(AuditActions) as [AuditAction, ...AuditAction[]];

export interface NewAuditEvent {
  entityType: AuditEntityType;
  entityId: string | number;
  action: AuditAction;
  fromStatus?: string | null;
  toStatus?: string | null;
  /** null = performed by the system (e.g. auto-assignment). */
  actorId: number | null;
  remarks?: string | null;
}

export interface AuditEvent {
  id: number;
  entityType: AuditEntityType;
  entityId: string;
  action: AuditAction;
  fromStatus: string | null;
  toStatus: string | null;
  actorId: number | null;
  actorName: string | null;
  remarks: string | null;
  createdAt: string;
}

export interface AuditEventFilter {
  entityType?: AuditEntityType;
  entityId?: string;
  action?: AuditAction;
  actorId?: number;
}

export type AuditSortField = 'createdAt';
