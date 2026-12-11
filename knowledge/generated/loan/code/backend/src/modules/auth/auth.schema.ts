/**
 * Implements: TC-10, API-02
 */
import { z } from 'zod';

export const loginBody = z.object({
  userId: z.string().trim().min(1).max(40),
  password: z.string().min(1).max(100),
});
export type LoginBody = z.infer<typeof loginBody>;
