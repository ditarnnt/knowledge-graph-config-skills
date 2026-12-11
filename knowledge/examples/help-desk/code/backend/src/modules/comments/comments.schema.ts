import { z } from 'zod';

export const ticketIdParams = z.object({ ticketId: z.coerce.number().int().positive() });
export type TicketIdParams = z.infer<typeof ticketIdParams>;

export const createCommentBody = z.object({
  body: z.string({ required_error: 'Required' }).trim().min(1, 'Required').max(2000, 'Must be at most 2000 characters'),
});
export type CreateCommentBody = z.infer<typeof createCommentBody>;
