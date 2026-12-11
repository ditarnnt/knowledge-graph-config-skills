/**
 * Implements: TC-15, API-27, API-28, API-29
 */
import { z } from 'zod';
import { VERIFICATION_TYPES } from '../../common/types';

export const verificationParams = z.object({
  id: z.coerce.number().int().positive(),
  type: z.enum(VERIFICATION_TYPES),
});
export type VerificationParams = z.infer<typeof verificationParams>;

export const recordBody = z.object({
  result: z.enum(['PASSED', 'FAILED', 'INCONCLUSIVE']),
  note: z.string().trim().max(500).default(''),
});
export type RecordBody = z.infer<typeof recordBody>;

export const optionalBody = z.object({ type: z.enum(VERIFICATION_TYPES) });
export const finaliseBody = z.object({
  result: z.enum(['VERIFIED', 'NOT_VERIFIED']),
  reason: z.string().trim().min(1, 'Required').max(500),
});
export type FinaliseBody = z.infer<typeof finaliseBody>;
