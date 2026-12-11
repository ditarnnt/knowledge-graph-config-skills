import { z } from 'zod';
import { PRIORITIES } from '../../common/types';

export const createCategoryBody = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z][A-Z0-9_]{1,29}$/, 'Must be 2-30 chars: letters, digits, underscore; starting with a letter'),
  name: z.string().trim().min(3, 'Must be at least 3 characters').max(60, 'Must be at most 60 characters'),
  description: z.string().trim().max(200, 'Must be at most 200 characters').nullish().transform((v) => v || null),
  defaultPriority: z.enum(PRIORITIES),
  slaHours: z.coerce.number().int('Must be a whole number').min(1).max(720),
});
export type CreateCategoryBody = z.infer<typeof createCategoryBody>;

export const updateCategoryBody = z
  .object({
    name: createCategoryBody.shape.name.optional(),
    description: z.string().trim().max(200, 'Must be at most 200 characters').nullable().optional(),
    defaultPriority: z.enum(PRIORITIES).optional(),
    slaHours: z.coerce.number().int('Must be a whole number').min(1).max(720).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((body) => Object.values(body).some((v) => v !== undefined), { message: 'At least one field must be provided' });
export type UpdateCategoryBody = z.infer<typeof updateCategoryBody>;

export const listCategoriesQuery = z.object({
  includeInactive: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
});
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuery>;
