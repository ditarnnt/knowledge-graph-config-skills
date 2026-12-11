/** SQL for ticket_attachments (metadata only - file bytes live in UPLOAD_DIR). */
import type { Database } from '../../db/connection';
import type { Attachment, AttachmentRecord, NewAttachment } from './attachments.types';

interface AttachmentRow {
  id: number;
  ticket_id: number;
  original_name: string;
  stored_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by: number;
  uploaded_by_name: string;
  created_at: string;
}

const SELECT_ATTACHMENTS = `
  SELECT a.id, a.ticket_id, a.original_name, a.stored_name, a.mime_type, a.size_bytes,
         a.uploaded_by, u.full_name AS uploaded_by_name, a.created_at
    FROM ticket_attachments a
    JOIN users u ON u.id = a.uploaded_by`;

const toRecord = (r: AttachmentRow): AttachmentRecord => ({
  id: r.id,
  ticketId: r.ticket_id,
  originalName: r.original_name,
  storedName: r.stored_name,
  mimeType: r.mime_type,
  sizeBytes: r.size_bytes,
  uploadedBy: r.uploaded_by,
  uploadedByName: r.uploaded_by_name,
  createdAt: r.created_at,
});

/** Strips internal fields before data leaves the service. */
export const toPublicAttachment = ({ storedName: _ignored, ...rest }: AttachmentRecord): Attachment => rest;

export class AttachmentsRepository {
  constructor(private readonly db: Database) {}

  listByTicket(ticketId: number): AttachmentRecord[] {
    const rows = this.db
      .prepare(`${SELECT_ATTACHMENTS} WHERE a.ticket_id = :ticketId ORDER BY a.created_at ASC, a.id ASC`)
      .all({ ticketId }) as unknown as AttachmentRow[];
    return rows.map(toRecord);
  }

  findById(id: number): AttachmentRecord | undefined {
    const row = this.db.prepare(`${SELECT_ATTACHMENTS} WHERE a.id = :id`).get({ id }) as AttachmentRow | undefined;
    return row ? toRecord(row) : undefined;
  }

  insert(attachment: NewAttachment): number {
    const result = this.db
      .prepare(
        `INSERT INTO ticket_attachments (ticket_id, original_name, stored_name, mime_type, size_bytes, uploaded_by, created_at)
         VALUES (:ticketId, :originalName, :storedName, :mimeType, :sizeBytes, :uploadedBy, :createdAt)`,
      )
      .run({ ...attachment });
    return Number(result.lastInsertRowid);
  }
}
