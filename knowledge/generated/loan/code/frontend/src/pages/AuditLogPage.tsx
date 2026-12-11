/** Implements: TC-06, SC-19, LON-F38, API-63, BRL-76 */
import { useState } from 'react';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { Pagination } from '../components/Pagination';
import { Table } from '../components/Table';
import { useAsync } from '../hooks/useAsync';
import { auditApi } from '../features/admin/api';
import { formatDateTime, humanize } from '../utils/format';

export function AuditLogPage() {
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const list = useAsync(() => auditApi.list({ entityType, action, from, to, page, pageSize: 20 }), [entityType, action, from, to, page]);

  return (
    <>
      <PageHeader title="Audit log" subtitle="Every business event, newest first. The log cannot be changed from the application." />
      <section className="card card--flush">
        <div className="filters">
          <input className="input" placeholder="Entity type" aria-label="Entity type" value={entityType} onChange={(e) => { setEntityType(e.target.value.toUpperCase()); setPage(1); }} />
          <input className="input" placeholder="Action" aria-label="Action" value={action} onChange={(e) => { setAction(e.target.value.toUpperCase()); setPage(1); }} />
          <input className="input" type="date" aria-label="From date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
          <input className="input" type="date" aria-label="To date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
        </div>
        <ErrorAlert error={list.error} />
        <Table
          caption="Audit log"
          rows={list.data?.data ?? []}
          loading={list.loading}
          rowKey={(a) => a.id}
          columns={[
            { key: 'at', header: 'Time', render: (a) => formatDateTime(a.createdAt) },
            { key: 'actor', header: 'Actor', render: (a) => a.actorName ?? 'System' },
            { key: 'entity', header: 'Entity', render: (a) => `${humanize(a.entityType)} ${a.entityId}` },
            { key: 'action', header: 'Action', render: (a) => humanize(a.action) },
            { key: 'changes', header: 'Changes', render: (a) => <pre className="prewrap">{a.changes ?? ''}{a.remarks ? `\n${a.remarks}` : ''}</pre> },
          ]}
        />
        {list.data?.meta && <Pagination {...list.data.meta} onChange={setPage} />}
      </section>
    </>
  );
}
