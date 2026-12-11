/**
 * Implements: TC-21, API-48, API-50
 */
import { z } from 'zod';
import { boolQuery, paginationQuery } from '../../common/http';
import { TASK_TYPES } from '../../common/types';

export const listTasksQuery = z.object({
  ...paginationQuery,
  status: z.enum(['OPEN', 'IN_PROGRESS', 'DONE']).optional(),
  taskType: z.enum(TASK_TYPES).optional(),
  assigneeId: z.coerce.number().int().positive().optional(),
  overdue: boolQuery.optional(),
});
export type ListTasksQuery = z.infer<typeof listTasksQuery>;

export const reassignBody = z.object({
  assigneeId: z.number().int().positive(),
  reason: z.string().trim().min(1, 'Required').max(500),
});
export type ReassignBody = z.infer<typeof reassignBody>;
