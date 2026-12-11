/**
 * Implements: TC-10, LON-F31, LON-F33, BRL-66, API-04, API-05, SEC-13
 * User directory and access maintenance. A user cannot change his or her own access; every change is
 * audited with old and new values.
 */
import { Errors } from '../../common/errors';
import { toPageResult } from '../../common/http';
import type { AuthUser, Clock, PageResult } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { AuditService } from '../audit/audit.service';
import type { ListUsersQuery, UpdateUserBody } from './users.schema';
import type { UsersRepository } from './users.repository';
import type { User } from './users.types';

export class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  list(query: ListUsersQuery, actor: AuthUser): PageResult<User> {
    if (actor.role === 'SALES_SUPERVISOR') {
      // The supervisor only needs active people to reassign tasks to.
      const { items, total } = this.repo.list({ q: query.q, role: query.role, isActive: true }, query);
      return toPageResult(items, total, query);
    }
    const { items, total } = this.repo.list({ q: query.q, role: query.role, isActive: query.isActive }, query);
    return toPageResult(items, total, query);
  }

  update(id: number, body: UpdateUserBody, actor: AuthUser): User {
    if (id === actor.id) throw Errors.forbidden('You cannot change your own access');
    const before = this.repo.findById(id);
    if (!before) throw Errors.notFound('User', id);
    const role = body.role ?? before.role;
    let tier = body.approverTier !== undefined ? body.approverTier : before.approverTier;
    if (role !== 'APPROVER') tier = null;
    if (role === 'APPROVER' && tier === null) {
      throw Errors.validation('Approver tier is required for an Approver', [{ field: 'approverTier', issue: 'Required for role APPROVER' }]);
    }
    const isActive = body.isActive ?? before.isActive;
    return this.transaction(() => {
      this.repo.update(id, { role, approverTier: tier, isActive }, this.now().toISOString());
      const changes: string[] = [];
      if (before.role !== role) changes.push(`role: ${before.role} -> ${role}`);
      if (before.approverTier !== tier) changes.push(`approverTier: ${before.approverTier ?? '-'} -> ${tier ?? '-'}`);
      if (before.isActive !== isActive) changes.push(`isActive: ${before.isActive} -> ${isActive}`);
      this.audit.record({
        entityType: 'USER',
        entityId: id,
        action: 'ACCESS_CHANGED',
        actorId: actor.id,
        changes: changes.join('\n') || null,
      });
      return this.repo.findById(id) as User;
    });
  }
}
