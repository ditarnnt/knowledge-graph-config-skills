/**
 * Implements: TC-18, API-39, API-40
 */
import { z } from 'zod';

export const tokenParams = z.object({ token: z.string().min(1).max(200) });
export type TokenParams = z.infer<typeof tokenParams>;

export const answerBody = z.object({
  answer: z.enum(['ACCEPT', 'DECLINE']),
  reason: z.string().trim().max(500).optional(),
});
export type AnswerBody = z.infer<typeof answerBody>;
