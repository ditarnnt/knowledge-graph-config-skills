/** Implements: TC-03, SC-04, SC-16, API-48, LON-F32, BRL-71 */
import { useNavigate } from 'react-router-dom';
import type { Task } from '../../api/types';
import { StatusBadge } from '../../components/StatusBadge';
import { Table, type Column } from '../../components/Table';
import { formatDateTime, humanize } from '../../utils/format';
import { routeForTask } from './stageRoute';

interface TaskListProps {
  rows: Task[];
  loading: boolean;
  extraColumns?: Column<Task>[];
}

export function TaskList({ rows, loading, extraColumns = [] }: TaskListProps) {
  const navigate = useNavigate();
  return (
    <Table
      caption="Tasks"
      rows={rows}
      loading={loading}
      rowKey={(t) => t.id}
      emptyText="No tasks."
      onRowClick={(t) => navigate(routeForTask(t.applicationId, t.taskType))}
      columns={[
        { key: 'app', header: 'Application', render: (t) => <span className="cell-title">{t.applicationNo}</span> },
        { key: 'stage', header: 'Stage', render: (t) => humanize(t.taskType) },
        { key: 'assignee', header: 'Assignee', render: (t) => t.assigneeName ?? 'Pool (unassigned)' },
        { key: 'due', header: 'Due', render: (t) => formatDateTime(t.dueAt) },
        { key: 'overdue', header: 'Overdue', render: (t) => (t.overdue ? <StatusBadge status="OVERDUE" /> : '') },
        { key: 'status', header: 'Status', render: (t) => <StatusBadge status={t.status} /> },
        ...extraColumns,
      ]}
    />
  );
}
