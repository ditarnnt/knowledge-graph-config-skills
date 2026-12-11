/**
 * Implements: TC-11, API-07
 */
import { z } from 'zod';
import { paginationQuery, searchQuery } from '../../common/http';

export const listLeadsQuery = z.object({
  ...paginationQuery,
  ...searchQuery,
  status: z.enum(['NEW', 'APPLIED']).optional(),
});
export type ListLeadsQuery = z.infer<typeof listLeadsQuery>;
