/**
 * Implements: TC-23, API-60, API-61, API-62
 */
import { z } from 'zod';
import { REPORT_CODES } from './reports.types';

export const codeParams = z.object({ code: z.enum(REPORT_CODES) });
export type CodeParams = z.infer<typeof codeParams>;

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
export const rangeQuery = z.object({ from: date, to: date });
export type RangeQuery = z.infer<typeof rangeQuery>;
export const rangeBody = z.object({ from: date, to: date });
