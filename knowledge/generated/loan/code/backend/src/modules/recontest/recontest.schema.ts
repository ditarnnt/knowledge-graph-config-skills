/**
 * Implements: TC-20, API-46, API-47
 */
import { z } from 'zod';

export const startBody = z.object({ reason: z.string().trim().min(1, 'Required').max(500) });
export type StartBody = z.infer<typeof startBody>;

export const decisionBody = z.object({
  outcome: z.enum(['ACCEPT', 'DECLINE']),
  note: z.string().trim().min(1, 'Required').max(500),
});
export type DecisionBody = z.infer<typeof decisionBody>;
