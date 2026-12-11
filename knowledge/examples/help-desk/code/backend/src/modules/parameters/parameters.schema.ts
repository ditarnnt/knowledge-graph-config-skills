import { z } from 'zod';

export const parameterKeyParams = z.object({
  key: z.string().regex(/^[A-Z][A-Z0-9_]{2,63}$/, 'Must be an UPPER_SNAKE_CASE parameter key'),
});
export type ParameterKeyParams = z.infer<typeof parameterKeyParams>;

/** Values are stored as text; the service validates them against the parameter definition. */
export const updateParameterBody = z.object({
  value: z.union([z.string().trim().min(1).max(200), z.number(), z.boolean()]).transform((v) => String(v)),
});
export type UpdateParameterBody = z.infer<typeof updateParameterBody>;
