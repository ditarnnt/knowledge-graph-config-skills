import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { TicketDetail } from '../api/types';
import { ErrorAlert } from '../components/Alert';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { AssignPanel } from '../features/tickets/AssignPanel';
import { AttachmentsPanel } from '../features/tickets/AttachmentsPanel';
import { AuditTrail } from '../features/tickets/AuditTrail';
import { CommentsPanel } from '../features/tickets/CommentsPanel';
import { TransitionPanel } from '../features/tickets/TransitionPanel';
import { ticketsApi } from '../features/tickets/api';
import { useAsync } from '../hooks/useAsync';
import { formatDateTime } from '../utils/format';

type Tab = 'comments' | 'attachments' | 'audit';

export function TicketDetailPage() {
  const id = Number(useParams().id);
  const loaded = useAsync(() => ticketsApi.get(id), [id]);
  const [ticket, setTicket] = useState<TicketDetail>();
  const [tab, setTab] = useState<Tab>('comments');
  const [auditKey, setAuditKey] = useState(0);

  useEffect(() => setTicket(loaded.data), [loaded.data]);
  const bumpAudit = () => setAuditKey((k) => k + 1);
  const onChanged = (t: TicketDetail) => {
    setTicket(t);
    bumpAudit();
  };

  if (loaded.error) return <ErrorAlert error={loaded.error} />;
  if (!ticket) return <p className="muted">Loading ticket…</p>;

  return (
    <>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link> / <span className="mono">{ticket.ticketNo}</span>
      </nav>
      <header className="page-header">
        <div>
          <h1 className="page-header__title">{ticket.title}</h1>
          <div className="button-row">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            {ticket.isOverdue && <span className="tag tag--danger">Overdue</span>}
          </div>
        </div>
      </header>

      <div className="detail-grid">
        <div className="stack">
          <section className="card">
            <h2 className="card__title">Description</h2>
            <p className="prewrap">{ticket.description}</p>
          </section>

          <section className="card card--flush">
            <div className="tabs" role="tablist">
              {(['comments', 'attachments', 'audit'] as Tab[]).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} className={`tabs__tab${tab === t ? ' tabs__tab--active' : ''}`} onClick={() => setTab(t)}>
                  {t === 'audit' ? 'Audit trail' : t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
            <div className="tabs__panel" role="tabpanel">
              {tab === 'comments' && <CommentsPanel ticketId={ticket.id} canComment={ticket.permissions.canComment} onAdded={bumpAudit} />}
              {tab === 'attachments' && <AttachmentsPanel ticketId={ticket.id} canUpload={ticket.permissions.canUpload} onUploaded={bumpAudit} />}
              {tab === 'audit' && <AuditTrail ticketId={ticket.id} refreshKey={auditKey} />}
            </div>
          </section>
        </div>

        <aside className="stack">
          <TransitionPanel ticket={ticket} onChanged={onChanged} />
          <AssignPanel ticket={ticket} onChanged={onChanged} />
          <section className="card">
            <h2 className="card__title">Details</h2>
            <dl className="details">
              <dt>Category</dt>
              <dd>{ticket.categoryName}</dd>
              <dt>Requester</dt>
              <dd>{ticket.requesterName}</dd>
              <dt>Assignee</dt>
              <dd>{ticket.assigneeName ?? <span className="muted">Unassigned</span>}</dd>
              <dt>Created</dt>
              <dd>{formatDateTime(ticket.createdAt)}</dd>
              <dt>Due (SLA)</dt>
              <dd className={ticket.isOverdue ? 'text-danger' : undefined}>{formatDateTime(ticket.dueAt)}</dd>
              <dt>Resolved</dt>
              <dd>{formatDateTime(ticket.resolvedAt)}</dd>
              <dt>Closed</dt>
              <dd>{formatDateTime(ticket.closedAt)}</dd>
            </dl>
          </section>
        </aside>
      </div>
    </>
  );
}
