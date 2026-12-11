import { useState } from 'react';
import type { AuditEvent } from '../api/types';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { Pagination } from '../components/Pagination';
import { Table } from '../components/Table';
import { auditApi } from '../features/audit/api';
import { useAsync } from '../hooks/useAsync';
import { formatDateTime, humanize } from '../utils/format';

const ENTITY_TYPES = ['TICKET', 'CATEGORY', 'SYSTEM_PARAMETER'];

/** Read-only, system-wide audit trail (SUPERVISOR / ADMIN). */
export function AuditLogPage() {
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const events = useAsync(() => auditApi.list({ entityType: entityType || undefined, page, pageSize: 20, sort: '-createdAt' }), [entityType, page]);

  return (
    <>
      <PageHeader title="Audit log" subtitle="Append-only record of every create, status change, assignment, upload and configuration change" />
      <div className="filters card">
        <select
          className="input"
          aria-label="Entity type"
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All entities</option>
          {ENTITY_TYPES.map((t) => (
            <option key={t} value={t}>
              {humanize(t)}
            </option>
          ))}
        </select>
      </div>
      <ErrorAlert error={events.error} />
      <div className="card card--flush">
        <Table<AuditEvent>
          caption="Audit events"
          rows={events.data?.data ?? []}
          rowKey={(e) => e.id}
          loading={events.loading}
          columns={[
            { key: 'when', header: 'When', render: (e) => formatDateTime(e.createdAt) },
            { key: 'entity', header: 'Entity', render: (e) => <span className="mono">{`${e.entityType} ${e.entityId}`}</span> },
            { key: 'action', header: 'Action', render: (e) => humanize(e.action) },
            { key: 'status', header: 'Status change', render: (e) => (e.toStatus && e.fromStatus !== e.toStatus ? `${e.fromStatus ?? '—'} → ${e.toStatus}` : '—') },
            { key: 'actor', header: 'Actor', render: (e) => e.actorName ?? 'System' },
            { key: 'remarks', header: 'Remarks', render: (e) => e.remarks ?? '' },
          ]}
        />
        {events.data && <Pagination {...events.data.meta} onChange={setPage} />}
      </div>
    </>
  );
}
