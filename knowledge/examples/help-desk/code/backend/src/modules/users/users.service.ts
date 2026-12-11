import { toPageResult } from '../../common/http';
import type { PageResult } from '../../common/types';
import type { UsersRepository } from './users.repository';
import type { ListUsersQuery } from './users.schema';
import type { User } from './users.types';

/** Read-only user directory (user administration is out of scope for this reference app). */
export class UsersService {
  constructor(private readonly repo: UsersRepository) {}

  async list(query: ListUsersQuery): Promise<PageResult<User>> {
    const page = { page: query.page, pageSize: query.pageSize };
    const { items, total } = this.repo.list({ role: query.role, isActive: query.isActive, q: query.q }, page, query.sort);
    return toPageResult(items, total, page);
  }
}
