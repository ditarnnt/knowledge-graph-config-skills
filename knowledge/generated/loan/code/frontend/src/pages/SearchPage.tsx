/** Implements: TC-06, SC-17, LON-F35, API-58, API-59, BRL-72, LON-NF08 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveBlob } from '../api/client';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { Pagination } from '../components/Pagination';
import { StatusBadge } from '../components/StatusBadge';
import { Table } from '../components/Table';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { searchApi } from '../features/admin/api';
import { formatDateTime, formatIdr, humanize } from '../utils/format';

const STATUSES = ['DRAFT', 'SUBMITTED', 'RETURNED', 'DATA_CHECK', 'VERIFICATION', 'CREDIT', 'APPROVAL', 'SKK_REVIEW', 'OFFER_SENT', 'PK_REVIEW', 'PRE_DISB', 'DISBURSED', 'REJECTED', 'RECONTEST', 'DECLINED', 'EXPIRED'];

interface Criteria {
  applicationNo: string; name: string; nationalId: string; status: string; createdFrom: string; createdTo: string;
  amountMin: string; amountMax: string; riskBand: string; tier: string; sort: string;
}
const EMPTY: Criteria = { applicationNo: '', name: '', nationalId: '', status: '', createdFrom: '', createdTo: '', amountMin: '', amountMax: '', riskBand: '', tier: '', sort: '-createdAt' };

export function SearchPage() {
  const navigate = useNavigate();
  const { run, busy } = useAction();
  const [draft, setDraft] = useState<Criteria>(EMPTY);
  const [applied, setApplied] = useState<Criteria>(EMPTY);
  const [page, setPage] = useState(1);
  const list = useAsync(() => searchApi.search({ ...applied, page, pageSize: 20 }), [applied, page]);

  const set = (key: keyof Criteria) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [key]: e.target.value }));

  async function exportCsv() {
    await run(async () => {
      const { blob, fileName } = await searchApi.exportCsv({ ...applied });
      saveBlob(blob, fileName);
    });
  }

  return (
    <>
      <PageHeader title="Advanced search" subtitle="Criteria are combined. National ID and phone are masked in results and export." actions={<button type="button" className="btn btn--secondary" disabled={busy} onClick={exportCsv}>Export CSV</button>} />
      <form className="card filters" aria-label="Search criteria" onSubmit={(e) => { e.preventDefault(); setApplied(draft); setPage(1); }}>
        <input className="input" placeholder="Application no." aria-label="Application no." value={draft.applicationNo} onChange={set('applicationNo')} />
        <input className="input" placeholder="Applicant name" aria-label="Applicant name" value={draft.name} onChange={set('name')} />
        <input className="input" placeholder="National ID" aria-label="National ID" value={draft.nationalId} onChange={set('nationalId')} />
        <select className="input" aria-label="Status" value={draft.status} onChange={set('status')}>
          <option value="">Any status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
        </select>
        <input className="input" type="date" aria-label="Created from" value={draft.createdFrom} onChange={set('createdFrom')} />
        <input className="input" type="date" aria-label="Created to" value={draft.createdTo} onChange={set('createdTo')} />
        <input className="input" type="number" placeholder="Min amount" aria-label="Min amount" value={draft.amountMin} onChange={set('amountMin')} />
        <input className="input" type="number" placeholder="Max amount" aria-label="Max amount" value={draft.amountMax} onChange={set('amountMax')} />
        <select className="input" aria-label="Risk band" value={draft.riskBand} onChange={set('riskBand')}>
          <option value="">Any band</option>
          {['A', 'B', 'C', 'D'].map((b) => <option key={b} value={b}>Band {b}</option>)}
        </select>
        <select className="input" aria-label="Tier" value={draft.tier} onChange={set('tier')}>
          <option value="">Any tier</option>
          {[1, 2, 3].map((t) => <option key={t} value={t}>Tier {t}</option>)}
        </select>
        <select className="input" aria-label="Sort" value={draft.sort} onChange={set('sort')}>
          <option value="-createdAt">Newest first</option>
          <option value="createdAt">Oldest first</option>
          <option value="-requestedAmount">Amount high to low</option>
          <option value="requestedAmount">Amount low to high</option>
          <option value="applicationNo">Application no.</option>
        </select>
        <button type="submit" className="btn btn--primary">Search</button>
        <button type="button" className="btn btn--ghost" onClick={() => { setDraft(EMPTY); setApplied(EMPTY); setPage(1); }}>Clear</button>
      </form>
      <section className="card card--flush">
        <ErrorAlert error={list.error} />
        <Table
          caption="Search results"
          rows={list.data?.data ?? []}
          loading={list.loading}
          rowKey={(r) => r.id}
          onRowClick={(r) => navigate(`/applications/${r.id}`)}
          columns={[
            { key: 'no', header: 'Application', render: (r) => <span className="cell-title">{r.applicationNo}</span> },
            { key: 'name', header: 'Applicant', render: (r) => r.applicantName },
            { key: 'nid', header: 'National ID', render: (r) => <span className="mono">{r.nationalId}</span> },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'amount', header: 'Requested', className: 'num', render: (r) => formatIdr(r.requestedAmount) },
            { key: 'band', header: 'Band / tier', render: (r) => `${r.riskBand ?? '-'} / ${r.tier ?? '-'}` },
            { key: 'owner', header: 'Owner', render: (r) => r.ownerName },
            { key: 'created', header: 'Created', render: (r) => formatDateTime(r.createdAt) },
          ]}
        />
        {list.data?.meta && <Pagination {...list.data.meta} onChange={setPage} />}
      </section>
    </>
  );
}
