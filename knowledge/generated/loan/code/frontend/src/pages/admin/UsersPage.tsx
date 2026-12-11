/** Implements: TC-06, SC-15, LON-F31, API-04, API-05, BRL-66 */
import { useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { ROLE_LABELS, ALL_ROLES } from '../../auth/roles';
import { ErrorAlert } from '../../components/Alert';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { Table } from '../../components/Table';
import { useAction } from '../../hooks/useAction';
import { useAsync } from '../../hooks/useAsync';
import { usersApi } from '../../features/admin/api';
import type { Role, UserRow } from '../../api/types';

export function UsersPage() {
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const { run, busy } = useAction();
  const list = useAsync(() => usersApi.list({ q, role, page, pageSize: 20 }), [q, role, page]);

  const change = async (u: UserRow, body: { role?: Role; approverTier?: number | null; isActive?: boolean }) => {
    if (await run(() => usersApi.update(u.id, body), 'User updated')) list.reload();
  };

  return (
    <>
      <PageHeader title="User access" subtitle="Change a role, approver tier or active status. You cannot change your own account." />
      <section className="card card--flush">
        <div className="filters">
          <input className="input filters__search" type="search" placeholder="Search user ID or name" aria-label="Search users" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <select className="input" aria-label="Role filter" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="">All roles</option>
            {ALL_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
        </div>
        <ErrorAlert error={list.error} />
        <Table
          caption="Users"
          rows={list.data?.data ?? []}
          loading={list.loading}
          rowKey={(u) => u.id}
          columns={[
            { key: 'id', header: 'User ID', render: (u) => <span className="mono">{u.userId}</span> },
            { key: 'name', header: 'Name', render: (u) => u.fullName },
            {
              key: 'role',
              header: 'Role',
              render: (u) => (
                <select className="input" aria-label={`Role of ${u.userId}`} value={u.role} disabled={busy || u.id === me?.id} onChange={(e) => change(u, { role: e.target.value as Role })}>
                  {ALL_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                </select>
              ),
            },
            {
              key: 'tier',
              header: 'Tier',
              render: (u) =>
                u.role === 'APPROVER' ? (
                  <select className="input input--narrow" aria-label={`Tier of ${u.userId}`} value={u.approverTier ?? ''} disabled={busy} onChange={(e) => change(u, { approverTier: Number(e.target.value) })}>
                    <option value="" disabled>-</option>
                    {[1, 2, 3].map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                ) : '-',
            },
            {
              key: 'active',
              header: 'Active',
              render: (u) => (
                <label className="switch">
                  <input type="checkbox" checked={u.isActive} disabled={busy || u.id === me?.id} onChange={(e) => change(u, { isActive: e.target.checked })} />
                  {u.isActive ? 'Active' : 'Inactive'}
                </label>
              ),
            },
          ]}
        />
        {list.data?.meta && <Pagination {...list.data.meta} onChange={setPage} />}
      </section>
    </>
  );
}
