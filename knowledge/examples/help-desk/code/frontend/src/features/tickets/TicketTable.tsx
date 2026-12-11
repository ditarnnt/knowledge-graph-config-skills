import { useNavigate } from 'react-router-dom';
import type { Ticket } from '../../api/types';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import { Table, type Column } from '../../components/Table';
import { formatDateTime } from '../../utils/format';

type OptionalColumn = 'requester' | 'assignee';

export function TicketTable({ tickets, loading, show = ['requester', 'assignee'] }: { tickets: Ticket[]; loading?: boolean; show?: OptionalColumn[] }) {
  const navigate = useNavigate();
  const columns: Column<Ticket>[] = [
    { key: 'no', header: 'Ticket', render: (t) => <span className="mono">{t.ticketNo}</span> },
    {
      key: 'title',
      header: 'Title',
      render: (t) => (
        <div>
          <div className="cell-title">{t.title}</div>
          <div className="cell-sub">{t.categoryName}</div>
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (t) => <StatusBadge status={t.status} /> },
    { key: 'priority', header: 'Priority', render: (t) => <PriorityBadge priority={t.priority} /> },
    ...(show.includes('requester') ? [{ key: 'requester', header: 'Requester', render: (t: Ticket) => t.requesterName }] : []),
    ...(show.includes('assignee')
      ? [{ key: 'assignee', header: 'Assignee', render: (t: Ticket) => t.assigneeName ?? <span className="muted">Unassigned</span> }]
      : []),
    {
      key: 'due',
      header: 'Due',
      render: (t) => (
        <span className={t.isOverdue ? 'text-danger' : undefined}>
          {formatDateTime(t.dueAt)}
          {t.isOverdue && <span className="tag tag--danger">Overdue</span>}
        </span>
      ),
    },
    { key: 'created', header: 'Created', render: (t) => formatDateTime(t.createdAt) },
  ];
  return (
    <Table
      caption="Tickets"
      columns={columns}
      rows={tickets}
      rowKey={(t) => t.id}
      loading={loading}
      onRowClick={(t) => navigate(`/tickets/${t.id}`)}
      emptyText="No tickets match the current filters."
    />
  );
}
