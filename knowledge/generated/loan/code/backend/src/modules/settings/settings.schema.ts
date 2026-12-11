/**
 * Implements: TC-22, API-54, API-56, API-57
 */
import { z } from 'zod';

export const strategyParams = z.object({ type: z.string().min(1).max(20) });
export const strategyBody = z.object({ requirement: z.enum(['REQUIRED', 'OPTIONAL', 'NOT_USED']) });
export type StrategyBody = z.infer<typeof strategyBody>;

export const addCopBody = z.object({ label: z.string().trim().min(1, 'Required').max(150) });
export const updateCopBody = z
  .object({
    label: z.string().trim().min(1).max(150).optional(),
    sortOrder: z.number().int().min(1).max(999).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => v.label !== undefined || v.sortOrder !== undefined || v.isActive !== undefined, 'Nothing to change');
export type UpdateCopBody = z.infer<typeof updateCopBody>;
