import { z } from 'zod';
import { paginationQuery, searchQuery, sortQuery } from '../../common/http';
import { ROLES } from '../../common/types';

export const listUsersQuery = z.object({
  ...paginationQuery,
  ...searchQuery,
  sort: sortQuery(['fullName', 'email', 'role', 'createdAt'], 'fullName'),
  role: z.enum(ROLES).optional(),
  isActive: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
});
export type ListUsersQuery = z.infer<typeof listUsersQuery>;
