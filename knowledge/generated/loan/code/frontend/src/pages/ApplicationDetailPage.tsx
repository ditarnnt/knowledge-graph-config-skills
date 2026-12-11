/** Implements: TC-03, SC-05, LON-F07, LON-F08, LON-F09, LON-F10, LON-F11, LON-F37, LON-F38, API-11, API-20 */
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { Details } from '../components/Details';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { Tabs } from '../components/Tabs';
import { useAsync } from '../hooks/useAsync';
import { applicationsApi } from '../features/applications/api';
import { AuditTab } from '../features/applications/AuditTab';
import { ChecksPanel } from '../features/applications/ChecksPanel';
import { DocumentsPanel } from '../features/applications/DocumentsPanel';
import { EddPanel } from '../features/applications/EddPanel';
import { NotificationsTab } from '../features/applications/NotificationsTab';
import { ReviewPanel } from '../features/applications/ReviewPanel';
import { TimelinePanel } from '../features/applications/TimelinePanel';
import { formatDate, formatIdr, humanize } from '../utils/format';
import type { ApplicationStatus } from '../api/types';

const CHECK_STATUSES: ApplicationStatus[] = ['DATA_CHECK', 'VERIFICATION', 'CREDIT', 'APPROVAL', 'SKK_REVIEW', 'OFFER_SENT', 'PK_REVIEW', 'PRE_DISB', 'DISBURSED', 'REJECTED', 'RECONTEST', 'DECLINED', 'EXPIRED'];

export function ApplicationDetailPage() {
  const id = Number(useParams().id);
  const [tab, setTab] = useState('documents');
  const [refreshKey, setRefreshKey] = useState(0);
  const detail = useAsync(() => applicationsApi.detail(id), [id, refreshKey]);
  const app = detail.data?.data;
  const showChecks = !!app && CHECK_STATUSES.includes(app.status);
  const checks = useAsync(() => (showChecks ? applicationsApi.checks(id) : Promise.resolve(undefined)), [id, showChecks, refreshKey]);

  const changed = () => setRefreshKey((n) => n + 1);

  if (detail.error) return <ErrorAlert error={detail.error} />;
  if (!app) return <p className="muted">Loading...</p>;
  const a = app.applicant ?? {};
  const actions = app.allowedActions;
  const stageLinks: Array<[string, string]> = [
    ['Verification', 'verification'], ['Credit assessment', 'credit'], ['Approval', 'approval'], ['Letters', 'letters'],
    ['Disbursement', 'disbursement'], ['Recontest', 'recontest'],
  ];

  return (
    <>
      <PageHeader
        title={`Application ${app.applicationNo}`}
        subtitle={`${a.fullName ?? 'No applicant name yet'} - owner ${app.ownerName}`}
        actions={<StatusBadge status={app.status} />}
      />
      {app.rejectReason && <div className="alert alert--error" role="alert">Rejected: {app.rejectReason}</div>}
      <div className="detail-grid">
        <div className="stack">
          {checks.data?.data && <section className="card"><h2 className="card__title">Check results</h2><ChecksPanel applicationId={app.id} view={checks.data.data} actions={actions} onChanged={changed} /></section>}
          <ReviewPanel applicationId={app.id} actions={actions} onChanged={changed} />
          {actions.includes('EDD_COMPLETE') && <EddPanel applicationId={app.id} onChanged={changed} />}
          <Tabs
            active={tab}
            onChange={setTab}
            tabs={[
              { key: 'documents', label: 'Documents', content: <DocumentsPanel applicationId={app.id} canUpload={false} /> },
              { key: 'timeline', label: 'Timeline', content: <TimelinePanel applicationId={app.id} refreshKey={refreshKey} /> },
              { key: 'audit', label: 'Audit trail', content: <AuditTab key={refreshKey} applicationId={app.id} /> },
              { key: 'notifications', label: 'Notifications', content: <NotificationsTab applicationId={app.id} /> },
            ]}
          />
        </div>
        <aside className="stack">
          <section className="card">
            <h2 className="card__title">Summary</h2>
            <Details
              items={[
                ['Applicant', a.fullName],
                ['National ID', <span key="n" className="mono">{a.nationalId}</span>],
                ['Date of birth', formatDate(a.dateOfBirth)],
                ['Employer', a.employerName],
                ['Monthly income', formatIdr(a.monthlyIncome)],
                ['Requested', `${formatIdr(a.requestedAmount)} / ${a.tenorMonths ?? '-'} months`],
                ['Purpose', a.purpose ? humanize(a.purpose) : '-'],
                ['Tier', app.tier ?? '-'],
                ['Verification', app.verificationResult ? humanize(app.verificationResult) : '-'],
                ['Submitted', formatDate(app.submittedAt)],
              ]}
            />
            {app.adverseFlag && <p className="tag tag--danger">Adverse result</p>}
          </section>
          <section className="card">
            <h2 className="card__title">Stages</h2>
            <ul className="checklist">
              {stageLinks.map(([label, path]) => (
                <li key={path}><Link to={`/applications/${app.id}/${path}`}>{label}</Link></li>
              ))}
              {app.permissions.canEdit && <li><Link to={`/applications/${app.id}/edit`}>Edit application</Link></li>}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
