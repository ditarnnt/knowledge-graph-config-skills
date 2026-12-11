import { z } from 'zod';

export const loginBody = z.object({
  email: z.string({ required_error: 'Required' }).trim().toLowerCase().email('Must be a valid e-mail address').max(254),
  password: z.string({ required_error: 'Required' }).min(1, 'Required').max(200),
});
export type LoginBody = z.infer<typeof loginBody>;
