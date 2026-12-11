import { z } from 'zod';
import { paginationQuery, sortQuery } from '../../common/http';
import { AUDIT_ACTIONS, AUDIT_ENTITY_TYPES } from './audit.types';

export const listAuditEventsQuery = z.object({
  ...paginationQuery,
  sort: sortQuery(['createdAt'], '-createdAt'),
  entityType: z.enum(AUDIT_ENTITY_TYPES).optional(),
  entityId: z.string().trim().min(1).max(64).optional(),
  action: z.enum(AUDIT_ACTIONS).optional(),
  actorId: z.coerce.number().int().positive().optional(),
});
export type ListAuditEventsQuery = z.infer<typeof listAuditEventsQuery>;
