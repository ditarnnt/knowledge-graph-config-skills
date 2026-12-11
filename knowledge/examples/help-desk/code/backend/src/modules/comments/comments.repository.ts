/** SQL for ticket_comments. */
import type { Database } from '../../db/connection';
import type { Comment, NewComment } from './comments.types';

interface CommentRow {
  id: number;
  ticket_id: number;
  author_id: number;
  author_name: string;
  author_role: string;
  body: string;
  created_at: string;
}

const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  ticketId: r.ticket_id,
  authorId: r.author_id,
  authorName: r.author_name,
  authorRole: r.author_role,
  body: r.body,
  createdAt: r.created_at,
});

const SELECT_COMMENTS = `
  SELECT c.id, c.ticket_id, c.author_id, u.full_name AS author_name, u.role AS author_role, c.body, c.created_at
    FROM ticket_comments c
    JOIN users u ON u.id = c.author_id`;

export class CommentsRepository {
  constructor(private readonly db: Database) {}

  listByTicket(ticketId: number): Comment[] {
    const rows = this.db
      .prepare(`${SELECT_COMMENTS} WHERE c.ticket_id = :ticketId ORDER BY c.created_at ASC, c.id ASC`)
      .all({ ticketId }) as unknown as CommentRow[];
    return rows.map(toComment);
  }

  findById(id: number): Comment | undefined {
    const row = this.db.prepare(`${SELECT_COMMENTS} WHERE c.id = :id`).get({ id }) as CommentRow | undefined;
    return row ? toComment(row) : undefined;
  }

  insert(comment: NewComment): number {
    const result = this.db
      .prepare('INSERT INTO ticket_comments (ticket_id, author_id, body, created_at) VALUES (:ticketId, :authorId, :body, :createdAt)')
      .run({ ...comment });
    return Number(result.lastInsertRowid);
  }
}
