/**
 * Implements: TC-17, API-38
 */
import { z } from 'zod';

export const letterReviewBody = z.object({
  decision: z.enum(['APPROVE', 'RETURN']),
  remarks: z.string().trim().max(500).default(''),
});
export type LetterReviewBody = z.infer<typeof letterReviewBody>;
