/**
 * Implements: TC-16, API-36
 */
import { z } from 'zod';

export const approvalBody = z.object({
  decision: z.enum(['APPROVE', 'REJECT', 'RETURN']),
  note: z.string().trim().max(500).default(''),
});
export type ApprovalBody = z.infer<typeof approvalBody>;
