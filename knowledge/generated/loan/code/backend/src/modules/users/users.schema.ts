/**
 * Implements: TC-10, API-04, API-05
 */
import { z } from 'zod';
import { boolQuery, paginationQuery, searchQuery } from '../../common/http';
import { ROLES } from '../../common/types';

export const listUsersQuery = z.object({
  ...paginationQuery,
  ...searchQuery,
  role: z.enum(ROLES).optional(),
  isActive: boolQuery.optional(),
});
export type ListUsersQuery = z.infer<typeof listUsersQuery>;

export const updateUserBody = z
  .object({
    role: z.enum(ROLES).optional(),
    approverTier: z.number().int().min(1).max(3).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => v.role !== undefined || v.approverTier !== undefined || v.isActive !== undefined, 'Nothing to change');
export type UpdateUserBody = z.infer<typeof updateUserBody>;
