/**
 * Implements: TC-14, API-21, API-22, API-23, API-25
 */
import { z } from 'zod';
import { CHECK_TYPES } from '../../common/types';

export const checkParams = z.object({
  id: z.coerce.number().int().positive(),
  checkType: z.enum(CHECK_TYPES),
});
export type CheckParams = z.infer<typeof checkParams>;

export const hitDecisionBody = z.object({
  decision: z.enum(['PROCEED', 'REJECT']),
  reason: z.string().trim().min(1, 'Required').max(500),
});
export type HitDecisionBody = z.infer<typeof hitDecisionBody>;

export const rejectBody = z.object({ reason: z.string().trim().min(1, 'Required').max(500) });
export type RejectBody = z.infer<typeof rejectBody>;

export const eddCompleteBody = z.object({ note: z.string().trim().max(500).default('') });
export type EddCompleteBody = z.infer<typeof eddCompleteBody>;
