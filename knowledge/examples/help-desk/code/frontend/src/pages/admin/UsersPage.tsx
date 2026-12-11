import { useState } from 'react';
import type { Role, User } from '../../api/types';
import { ErrorAlert } from '../../components/Alert';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { Table } from '../../components/Table';
import { ROLE_LABELS } from '../../auth/roles';
import { adminApi } from '../../features/admin/api';
import { useAsync } from '../../hooks/useAsync';
import { formatDateTime } from '../../utils/format';

/** Read-only user directory (user management is out of scope for the reference app). */
export function UsersPage() {
  const [role, setRole] = useState<Role | ''>('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const users = useAsync(() => adminApi.users({ role: role || undefined, q: q || undefined, page, pageSize: 20 }), [role, q, page]);

  return (
    <>
      <PageHeader title="Users" subtitle="Synthetic demo accounts (read-only)" />
      <div className="filters card">
        <input
          className="input filters__search"
          type="search"
          placeholder="Search name or e-mail…"
          aria-label="Search users"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="input"
          aria-label="Role"
          value={role}
          onChange={(e) => {
            setRole(e.target.value as Role | '');
            setPage(1);
          }}
        >
          <option value="">All roles</option>
          {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </div>
      <ErrorAlert error={users.error} />
      <div className="card card--flush">
        <Table<User>
          caption="Users"
          rows={users.data?.data ?? []}
          rowKey={(u) => u.id}
          loading={users.loading}
          columns={[
            { key: 'name', header: 'Name', render: (u) => u.fullName },
            { key: 'email', header: 'E-mail', render: (u) => <span className="mono">{u.email}</span> },
            { key: 'role', header: 'Role', render: (u) => ROLE_LABELS[u.role] },
            { key: 'active', header: 'Status', render: (u) => <span className={`tag ${u.isActive ? 'tag--ok' : ''}`}>{u.isActive ? 'Active' : 'Inactive'}</span> },
            { key: 'created', header: 'Created', render: (u) => formatDateTime(u.createdAt) },
          ]}
        />
        {users.data && <Pagination {...users.data.meta} onChange={setPage} />}
      </div>
    </>
  );
}
