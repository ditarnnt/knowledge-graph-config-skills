/** Implements: TC-02, SC-02, LON-F02, LON-F03, API-07, API-09 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { Pagination } from '../components/Pagination';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { leadsApi } from '../features/leads/api';
import { LeadTable } from '../features/leads/LeadTable';
import { LeadUpload } from '../features/leads/LeadUpload';
import type { Lead } from '../api/types';

export function LeadsPage() {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const { run } = useAction();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const isOfficer = hasRole('SALES_OFFICER');

  const list = useAsync(() => leadsApi.list({ q, status, page, pageSize: 20 }), [q, status, page]);

  async function start(lead: Lead) {
    let applicationId: number | undefined;
    const ok = await run(async () => {
      applicationId = (await leadsApi.startApplication(lead.id)).data.applicationId;
    }, 'Application started from the lead');
    if (ok && applicationId) navigate(`/applications/${applicationId}/edit`);
  }

  return (
    <>
      <PageHeader title="Leads" subtitle="Upload leads and start applications from them." />
      {isOfficer && <LeadUpload onUploaded={list.reload} />}
      <section className="card card--flush">
        <div className="filters">
          <input className="input filters__search" type="search" placeholder="Search name or employer" aria-label="Search leads" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <select className="input" aria-label="Lead status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="NEW">New</option>
            <option value="APPLIED">Applied</option>
          </select>
        </div>
        <ErrorAlert error={list.error} />
        <LeadTable rows={list.data?.data ?? []} loading={list.loading} canStart={isOfficer} onStart={start} />
        {list.data?.meta && <Pagination {...list.data.meta} onChange={setPage} />}
      </section>
    </>
  );
}
