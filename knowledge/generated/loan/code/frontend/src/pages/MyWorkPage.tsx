/** Implements: TC-03, SC-04, LON-F32, LON-F11, API-48, API-49, BRL-69 */
import { useNavigate } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { useToast } from '../components/Toast';
import { TaskList } from '../features/tasks/TaskList';
import { routeForTask } from '../features/tasks/stageRoute';
import { tasksApi } from '../features/tasks/api';
import { useAuth } from '../auth/AuthContext';
import type { Task } from '../api/types';

export function MyWorkPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notify } = useToast();
  const { run, busy } = useAction();
  const mine = useAsync(() => tasksApi.list({ pageSize: 100 }), []);
  const rows = (mine.data?.data ?? []).filter((t) => t.status !== 'DONE' && (t.assigneeId === user?.id || t.assigneeId === null));
  const own = rows.filter((t) => t.assigneeId === user?.id).length;

  async function getNext() {
    let task: Task | undefined;
    const ok = await run(async () => {
      const { data } = await tasksApi.next();
      if ('message' in data) notify('info', data.message);
      else task = data;
    });
    mine.reload();
    if (ok && task) navigate(routeForTask(task.applicationId, task.taskType));
  }

  return (
    <>
      <PageHeader
        title="My work"
        subtitle={`Open tasks of ${user?.name ?? 'you'} (${own} assigned to you).`}
        actions={<button type="button" className="btn btn--primary" disabled={busy} onClick={getNext}>Get next work</button>}
      />
      <section className="card card--flush">
        <ErrorAlert error={mine.error} />
        <TaskList rows={rows} loading={mine.loading} />
      </section>
    </>
  );
}
