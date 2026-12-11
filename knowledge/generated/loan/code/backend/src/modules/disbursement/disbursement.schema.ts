/**
 * Implements: TC-19, API-42
 */
import { z } from 'zod';

export const copParams = z.object({
  id: z.coerce.number().int().positive(),
  itemId: z.coerce.number().int().positive(),
});
export type CopParams = z.infer<typeof copParams>;
