/**
 * Implements: TC-22, API-52
 */
import { z } from 'zod';

export const parameterKeyParams = z.object({ key: z.string().regex(/^[A-Z][A-Z0-9_]{1,40}$/) });
export const updateParameterBody = z.object({ value: z.union([z.string(), z.number()]).transform((v) => String(v)) });
export type UpdateParameterBody = z.infer<typeof updateParameterBody>;
