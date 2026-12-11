/**
 * Implements: TC-23, API-58, API-59
 */
import { z } from 'zod';
import { APPLICATION_STATUSES } from '../../common/types';
import { paginationQuery, sortQuery } from '../../common/http';

export const SEARCH_SORT_FIELDS = ['createdAt', 'applicationNo', 'requestedAmount', 'status'] as const;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

const criteria = {
  applicationNo: z.string().trim().max(100).optional(),
  name: z.string().trim().max(100).optional(),
  nationalId: z.string().trim().max(20).optional(),
  status: z.enum(APPLICATION_STATUSES).optional(),
  createdFrom: isoDate.optional(),
  createdTo: isoDate.optional(),
  amountMin: z.coerce.number().int().min(0).optional(),
  amountMax: z.coerce.number().int().min(0).optional(),
  ownerId: z.coerce.number().int().positive().optional(),
  assigneeId: z.coerce.number().int().positive().optional(),
  riskBand: z.enum(['A', 'B', 'C', 'D']).optional(),
  tier: z.coerce.number().int().min(1).max(3).optional(),
};

export const searchQuery = z.object({
  ...paginationQuery,
  ...criteria,
  sort: sortQuery(SEARCH_SORT_FIELDS, '-createdAt'),
});
export type SearchQuery = z.infer<typeof searchQuery>;

export const exportQuery = z.object({ ...criteria, sort: sortQuery(SEARCH_SORT_FIELDS, '-createdAt') });
export type ExportQuery = z.infer<typeof exportQuery>;
