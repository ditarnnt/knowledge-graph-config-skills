/**
 * Implements: TC-10, TC-26, LON-F01, LON-F31, ENT-01
 */
import { BaseRepository, type SqlValue } from '../../db/base';
import { offsetOf } from '../../common/http';
import type { PageRequest } from '../../common/types';
import { likePattern, toBool } from '../../db/sql';
import type { NewUser, User, UserCredentials } from './users.types';

type UserRow = Omit<User, 'isActive'> & { isActive: number };
type CredRow = UserRow & { passwordHash: string };

const COLS = 'id, user_id, full_name, email, role, approver_tier, is_active, created_at, updated_at';

const toUser = (r: UserRow): User => ({ ...r, isActive: toBool(r.isActive) });

export class UsersRepository extends BaseRepository {
  findById(id: number): User | undefined {
    const r = this.one<UserRow>(`SELECT ${COLS} FROM users WHERE id = ?`, id);
    return r ? toUser(r) : undefined;
  }

  findCredentialsByUserId(userId: string): UserCredentials | undefined {
    const r = this.one<CredRow>(`SELECT ${COLS}, password_hash FROM users WHERE user_id = ?`, userId);
    return r ? { ...toUser(r), passwordHash: r.passwordHash } : undefined;
  }

  insert(user: NewUser, nowIso: string): number {
    return this.run(
      `INSERT INTO users (user_id, full_name, email, role, approver_tier, password_hash, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      user.userId, user.fullName, user.email, user.role, user.approverTier, user.passwordHash, nowIso, nowIso,
    ).id;
  }

  list(filter: { q?: string; role?: string; isActive?: boolean }, page: PageRequest): { items: User[]; total: number } {
    const where: string[] = [];
    const params: SqlValue[] = [];
    if (filter.q) {
      where.push("(lower(user_id) LIKE ? ESCAPE '\\' OR lower(full_name) LIKE ? ESCAPE '\\')");
      params.push(likePattern(filter.q), likePattern(filter.q));
    }
    if (filter.role) { where.push('role = ?'); params.push(filter.role); }
    if (filter.isActive !== undefined) { where.push('is_active = ?'); params.push(filter.isActive ? 1 : 0); }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
    const total = this.scalar(`SELECT COUNT(*) FROM users${clause}`, ...params);
    const items = this.all<UserRow>(
      `SELECT ${COLS} FROM users${clause} ORDER BY user_id LIMIT ? OFFSET ?`, ...params, page.pageSize, offsetOf(page),
    ).map(toUser);
    return { items, total };
  }

  update(id: number, fields: { role: string; approverTier: number | null; isActive: boolean }, nowIso: string): void {
    this.run(
      'UPDATE users SET role = ?, approver_tier = ?, is_active = ?, updated_at = ? WHERE id = ?',
      fields.role, fields.approverTier, fields.isActive ? 1 : 0, nowIso, id,
    );
  }

  /** Active users of a role, with their open-task count and last assignment time (for auto assignment). */
  candidatesForRole(role: string): Array<{ id: number; approverTier: number | null; openTasks: number; lastAssignedAt: string | null }> {
    return this.all(
      `SELECT u.id, u.approver_tier,
              (SELECT COUNT(*) FROM tasks t WHERE t.assignee_id = u.id AND t.status IN ('OPEN','IN_PROGRESS')) AS open_tasks,
              (SELECT MAX(t.assigned_at) FROM tasks t WHERE t.assignee_id = u.id) AS last_assigned_at
       FROM users u WHERE u.role = ? AND u.is_active = 1 ORDER BY u.id`,
      role,
    );
  }

  count(): number {
    return this.scalar('SELECT COUNT(*) FROM users');
  }
}
