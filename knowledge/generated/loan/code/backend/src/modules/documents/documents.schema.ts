/**
 * Implements: TC-13, API-19
 */
import { z } from 'zod';

export const documentParams = z.object({
  id: z.coerce.number().int().positive(),
  docId: z.coerce.number().int().positive(),
});
export type DocumentParams = z.infer<typeof documentParams>;
