/** Implements: TC-03, SC-05, API-16, LON-F38, BRL-76 */
import { useState } from 'react';
import { ErrorAlert } from '../../components/Alert';
import { Pagination } from '../../components/Pagination';
import { Table } from '../../components/Table';
import { useAsync } from '../../hooks/useAsync';
import { formatDateTime, humanize } from '../../utils/format';
import { applicationsApi } from './api';

export function AuditTab({ applicationId }: { applicationId: number }) {
  const [page, setPage] = useState(1);
  const audit = useAsync(() => applicationsApi.audit(applicationId, { page, pageSize: 10 }), [applicationId, page]);
  return (
    <div className="stack">
      <ErrorAlert error={audit.error} />
      <Table
        caption="Audit trail"
        rows={audit.data?.data ?? []}
        loading={audit.loading}
        rowKey={(a) => a.id}
        columns={[
          { key: 'at', header: 'Time', render: (a) => formatDateTime(a.createdAt) },
          { key: 'who', header: 'Actor', render: (a) => a.actorName ?? 'System' },
          { key: 'action', header: 'Action', render: (a) => `${humanize(a.entityType)}: ${humanize(a.action)}` },
          { key: 'changes', header: 'Changes', render: (a) => <pre className="prewrap">{a.changes ?? ''}{a.remarks ? `\n${a.remarks}` : ''}</pre> },
        ]}
      />
      {audit.data?.meta && <Pagination {...audit.data.meta} onChange={setPage} />}
    </div>
  );
}
