import { z } from 'zod';

export const ticketAttachmentParams = z.object({ ticketId: z.coerce.number().int().positive() });
export type TicketAttachmentParams = z.infer<typeof ticketAttachmentParams>;

export const attachmentDownloadParams = ticketAttachmentParams.extend({
  attachmentId: z.coerce.number().int().positive(),
});
export type AttachmentDownloadParams = z.infer<typeof attachmentDownloadParams>;
