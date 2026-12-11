/** SQL for the users table. */
import type { SQLInputValue } from 'node:sqlite';
import { offsetOf } from '../../common/http';
import type { PageRequest, Role, SortSpec } from '../../common/types';
import type { Database } from '../../db/connection';
import { likePattern } from '../../db/sql';
import type { NewUser, User, UserCredentials, UserFilter, UserSortField } from './users.types';

interface UserRow {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  is_active: number;
  created_at: string;
  password_hash?: string;
}

const PUBLIC_COLUMNS = 'id, email, full_name, role, is_active, created_at';
const SORT_COLUMNS: Record<UserSortField, string> = {
  fullName: 'full_name',
  email: 'email',
  role: 'role',
  createdAt: 'created_at',
};

const toUser = (r: UserRow): User => ({
  id: r.id,
  email: r.email,
  fullName: r.full_name,
  role: r.role,
  isActive: r.is_active === 1,
  createdAt: r.created_at,
});

export class UsersRepository {
  constructor(private readonly db: Database) {}

  findById(id: number): User | undefined {
    const row = this.db.prepare(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = :id`).get({ id }) as UserRow | undefined;
    return row ? toUser(row) : undefined;
  }

  findCredentialsByEmail(email: string): UserCredentials | undefined {
    const row = this.db
      .prepare('SELECT id, full_name, role, is_active, password_hash FROM users WHERE email = :email')
      .get({ email: email.toLowerCase() }) as UserRow | undefined;
    if (!row) return undefined;
    return { id: row.id, fullName: row.full_name, role: row.role, isActive: row.is_active === 1, passwordHash: row.password_hash! };
  }

  list(filter: UserFilter, page: PageRequest, sort: SortSpec<UserSortField>): { items: User[]; total: number } {
    const where: string[] = [];
    const params: Record<string, SQLInputValue> = {};
    if (filter.role) {
      where.push('role = :role');
      params.role = filter.role;
    }
    if (filter.isActive !== undefined) {
      where.push('is_active = :isActive');
      params.isActive = filter.isActive ? 1 : 0;
    }
    if (filter.q) {
      where.push("(lower(full_name) LIKE :q ESCAPE '\\' OR lower(email) LIKE :q ESCAPE '\\')");
      params.q = likePattern(filter.q);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const dir = sort.direction === 'desc' ? 'DESC' : 'ASC';
    const total = (this.db.prepare(`SELECT COUNT(*) AS total FROM users ${whereSql}`).get(params) as { total: number }).total;
    const rows = this.db
      .prepare(`SELECT ${PUBLIC_COLUMNS} FROM users ${whereSql} ORDER BY ${SORT_COLUMNS[sort.field]} ${dir}, id ${dir} LIMIT :limit OFFSET :offset`)
      .all({ ...params, limit: page.pageSize, offset: offsetOf(page) }) as unknown as UserRow[];
    return { items: rows.map(toUser), total };
  }

  insert(user: NewUser, now: string): number {
    const result = this.db
      .prepare(
        `INSERT INTO users (email, full_name, role, password_hash, is_active, created_at, updated_at)
         VALUES (:email, :fullName, :role, :passwordHash, 1, :now, :now)`,
      )
      .run({ email: user.email.toLowerCase(), fullName: user.fullName, role: user.role, passwordHash: user.passwordHash, now });
    return Number(result.lastInsertRowid);
  }
}
