/**
 * Implements: TC-24, API-16, API-63
 */
import { z } from 'zod';
import { paginationQuery } from '../../common/http';

const dateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/, 'Use YYYY-MM-DD or ISO date-time');

export const auditListQuery = z.object({
  ...paginationQuery,
  entityType: z.string().max(40).optional(),
  action: z.string().max(40).optional(),
  actorId: z.coerce.number().int().positive().optional(),
  from: dateTime.optional(),
  to: dateTime.optional(),
});
export type AuditListQuery = z.infer<typeof auditListQuery>;

export const applicationAuditQuery = z.object({ ...paginationQuery });
export type ApplicationAuditQuery = z.infer<typeof applicationAuditQuery>;
