/**
 * Implements: TC-24, LON-F38, ENT-23
 */
export interface NewAuditEvent {
  entityType: string;
  entityId: string | number;
  applicationId?: number | null;
  action: string;
  /** null = System. */
  actorId?: number | null;
  /** "field: old -> new" lines; never document content. */
  changes?: string | null;
  remarks?: string | null;
}

export interface AuditEvent {
  id: number;
  entityType: string;
  entityId: string;
  applicationId: number | null;
  action: string;
  actorId: number | null;
  actorName: string | null;
  changes: string | null;
  remarks: string | null;
  createdAt: string;
}

export interface AuditFilter {
  entityType?: string;
  action?: string;
  actorId?: number;
  applicationId?: number;
  from?: string;
  to?: string;
}
