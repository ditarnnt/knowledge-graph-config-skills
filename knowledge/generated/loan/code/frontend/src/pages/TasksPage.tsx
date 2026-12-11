/** Implements: TC-03, SC-16, LON-F33, LON-F34, API-48, API-50 */
import { useState } from 'react';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { Pagination } from '../components/Pagination';
import { useAsync } from '../hooks/useAsync';
import { ReassignDialog } from '../features/tasks/ReassignDialog';
import { TaskList } from '../features/tasks/TaskList';
import { tasksApi } from '../features/tasks/api';
import { usersApi } from '../features/admin/api';
import type { Task } from '../api/types';

export function TasksPage() {
  const [status, setStatus] = useState('');
  const [overdue, setOverdue] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Task>();
  const list = useAsync(() => tasksApi.list({ status, overdue: overdue || undefined, page, pageSize: 20 }), [status, overdue, page]);
  const users = useAsync(() => usersApi.list({ pageSize: 100, isActive: true }), []);

  return (
    <>
      <PageHeader title="Task management" subtitle="All tasks. Reassign an open task to another user of the same role." />
      {selected && (
        <ReassignDialog
          task={selected}
          candidates={users.data?.data ?? []}
          onClose={() => setSelected(undefined)}
          onDone={() => { setSelected(undefined); list.reload(); }}
        />
      )}
      <section className="card card--flush">
        <div className="filters">
          <select className="input" aria-label="Task status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="DONE">Done</option>
          </select>
          <label className="checkbox">
            <input type="checkbox" checked={overdue} onChange={(e) => { setOverdue(e.target.checked); setPage(1); }} /> Overdue only
          </label>
        </div>
        <ErrorAlert error={list.error} />
        <TaskList
          rows={list.data?.data ?? []}
          loading={list.loading}
          extraColumns={[
            {
              key: 'reassign',
              header: '',
              render: (t) =>
                t.status !== 'DONE' && (
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={(e) => { e.stopPropagation(); setSelected(t); }}
                  >
                    Reassign
                  </button>
                ),
            },
          ]}
        />
        {list.data?.meta && <Pagination {...list.data.meta} onChange={setPage} />}
      </section>
    </>
  );
}
