/** Implements: TC-02, SC-02, API-07, API-09, LON-F03, BRL-09, LON-NF08 */
import type { Lead } from '../../api/types';
import { StatusBadge } from '../../components/StatusBadge';
import { Table } from '../../components/Table';
import { formatDateTime } from '../../utils/format';

interface LeadTableProps {
  rows: Lead[];
  loading: boolean;
  canStart: boolean;
  onStart: (lead: Lead) => void;
}

export function LeadTable({ rows, loading, canStart, onStart }: LeadTableProps) {
  return (
    <Table
      caption="Leads"
      rows={rows}
      loading={loading}
      rowKey={(r) => r.id}
      emptyText="No leads yet. Upload a lead file."
      columns={[
        { key: 'name', header: 'Name', render: (r) => <span className="cell-title">{r.fullName}</span> },
        { key: 'nid', header: 'National ID', render: (r) => <span className="mono">{r.nationalId}</span> },
        { key: 'phone', header: 'Phone', render: (r) => <span className="mono">{r.mobilePhone}</span> },
        { key: 'employer', header: 'Employer', render: (r) => r.employerName },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        { key: 'created', header: 'Created', render: (r) => formatDateTime(r.createdAt) },
        {
          key: 'action',
          header: '',
          render: (r) =>
            canStart && (
              <button type="button" className="btn btn--secondary btn--sm" disabled={r.status === 'APPLIED'} onClick={() => onStart(r)}>
                Start application
              </button>
            ),
        },
      ]}
    />
  );
}
