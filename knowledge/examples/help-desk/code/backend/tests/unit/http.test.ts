import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, paginationQuery, parsePagination, sortQuery, toPageResult } from '../../src/common/http';

describe('common/http - pagination and sorting', () => {
  it('[UT-HD-021] applies pagination defaults page=1 and pageSize=20', () => {
    expect(parsePagination({})).toEqual({ page: 1, pageSize: DEFAULT_PAGE_SIZE });
    expect(parsePagination({ page: '3', pageSize: '50' })).toEqual({ page: 3, pageSize: 50 });
  });

  it('[UT-HD-022] rejects pageSize above 100 and page below 1', () => {
    const schema = z.object(paginationQuery);
    expect(schema.safeParse({ pageSize: String(MAX_PAGE_SIZE + 1) }).success).toBe(false);
    expect(schema.safeParse({ page: '0' }).success).toBe(false);
  });

  it('[UT-HD-023] parses sort "-createdAt" as descending and "priority" as ascending; uses the default when absent', () => {
    const schema = sortQuery(['createdAt', 'priority'], '-createdAt');
    expect(schema.parse('-createdAt')).toEqual({ field: 'createdAt', direction: 'desc' });
    expect(schema.parse('priority')).toEqual({ field: 'priority', direction: 'asc' });
    expect(schema.parse(undefined)).toEqual({ field: 'createdAt', direction: 'desc' });
  });

  it('[UT-HD-024] rejects sort fields that are not allow-listed (prevents ORDER BY injection)', () => {
    const schema = sortQuery(['createdAt'], '-createdAt');
    expect(schema.safeParse('password_hash').success).toBe(false);
    expect(schema.safeParse('-createdAt; DROP TABLE tickets').success).toBe(false);
  });

  it('[UT-HD-025] toPageResult builds the list payload used for the meta envelope', () => {
    expect(toPageResult(['a'], 57, { page: 2, pageSize: 20 })).toEqual({ items: ['a'], total: 57, page: 2, pageSize: 20 });
  });
});
