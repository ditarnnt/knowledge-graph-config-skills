/**
 * Implements: TC-16, API-32, API-33, API-35
 */
import { z } from 'zod';

const reason = z.string().trim().min(1, 'Required').max(500);

export const limitBody = z.object({ limit: z.number().int().min(0), reason });
export type LimitBody = z.infer<typeof limitBody>;

export const structureBody = z.object({ amount: z.number().int().positive(), tenor: z.number().int().positive(), reason });
export type StructureBody = z.infer<typeof structureBody>;

export const creditRejectBody = z.object({ reason });
export type CreditRejectBody = z.infer<typeof creditRejectBody>;
