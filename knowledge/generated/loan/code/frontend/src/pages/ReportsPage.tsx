/** Implements: TC-06, SC-18, LON-F36, API-60, API-61, API-62, RPT-01, RPT-02, RPT-03, RPT-04 */
import { useState } from 'react';
import { saveBlob } from '../api/client';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { Table } from '../components/Table';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { reportsApi } from '../features/admin/api';
import { formatDateTime, today } from '../utils/format';

const REPORTS = [
  { code: 'RPT-01', label: 'Pipeline by status' },
  { code: 'RPT-02', label: 'Turnaround time by stage' },
  { code: 'RPT-03', label: 'Approval outcome summary' },
  { code: 'RPT-04', label: 'Disbursement summary' },
];

export function ReportsPage() {
  const year = today().slice(0, 4);
  const [code, setCode] = useState('RPT-01');
  const [from, setFrom] = useState(`${year}-01-01`);
  const [to, setTo] = useState(today());
  const [rangeError, setRangeError] = useState<string>();
  const { run, busy } = useAction();
  const report = useAsync(() => reportsApi.get(code, from, to), [code, from, to]);
  const data = report.data?.data;

  const validRange = () => {
    if (from > to) { setRangeError('From date must not be after the To date'); return false; }
    setRangeError(undefined);
    return true;
  };

  return (
    <>
      <PageHeader title="Reports" subtitle="Latest snapshot for the chosen date range." />
      <div className="card filters">
        <select className="input" aria-label="Report" value={code} onChange={(e) => setCode(e.target.value)}>
          {REPORTS.map((r) => <option key={r.code} value={r.code}>{r.code} - {r.label}</option>)}
        </select>
        <input className="input" type="date" aria-label="From" value={from} onChange={(e) => { setFrom(e.target.value); setRangeError(undefined); }} />
        <input className="input" type="date" aria-label="To" value={to} onChange={(e) => { setTo(e.target.value); setRangeError(undefined); }} />
        <button type="button" className="btn btn--secondary" disabled={busy} onClick={async () => { if (validRange() && await run(() => reportsApi.refresh(code, from, to), 'Report refreshed')) report.reload(); }}>Refresh</button>
        <button type="button" className="btn btn--ghost" disabled={busy} onClick={async () => { if (!validRange()) return; await run(async () => { const f = await reportsApi.exportCsv(code, from, to); saveBlob(f.blob, f.fileName); }); }}>Export CSV</button>
      </div>
      {rangeError && <div className="alert alert--error" role="alert">{rangeError}</div>}
      <ErrorAlert error={report.error} />
      {data && (
        <section className="card card--flush" aria-label={data.title}>
          <div className="card"><h2 className="card__title">{data.title}</h2><span className="cell-sub">Generated {formatDateTime(data.generatedAt)}</span></div>
          <Table
            caption={data.title}
            rows={data.rows.map((cells, index) => ({ index, cells }))}
            rowKey={(r) => r.index}
            columns={data.columns.map((c, i) => ({ key: c, header: c, render: (r: { cells: Array<string | number | null> }) => String(r.cells[i] ?? '-') }))}
            emptyText="No data for this range."
          />
        </section>
      )}
    </>
  );
}
