/** Ticket comments. Visibility and "can contribute" rules are delegated to TicketsService. */
import type { AuthUser, Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { AuditService } from '../audit/audit.service';
import { AuditActions } from '../audit/audit.types';
import type { TicketsService } from '../tickets/tickets.service';
import type { CommentsRepository } from './comments.repository';
import type { Comment } from './comments.types';

export class CommentsService {
  constructor(
    private readonly repo: CommentsRepository,
    private readonly tickets: TicketsService,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  async list(ticketId: number, actor: AuthUser): Promise<Comment[]> {
    this.tickets.getAccessibleTicket(ticketId, actor);
    return this.repo.listByTicket(ticketId);
  }

  async add(ticketId: number, body: string, actor: AuthUser): Promise<Comment> {
    return this.transaction(() => {
      const ticket = this.tickets.getAccessibleTicket(ticketId, actor);
      this.tickets.assertCanContribute(ticket, actor);
      const id = this.repo.insert({ ticketId, authorId: actor.id, body, createdAt: this.now().toISOString() });
      this.audit.record({
        entityType: 'TICKET',
        entityId: ticketId,
        action: AuditActions.COMMENT_ADDED,
        actorId: actor.id,
        remarks: `Comment #${id} added`, // content is not copied into the audit trail
      });
      return this.repo.findById(id)!;
    });
  }
}
