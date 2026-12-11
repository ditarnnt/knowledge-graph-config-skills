/** Implements: TC-05, SC-13, LON-F29, API-46, API-47, BRL-recontest */
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { ReasonForm } from '../components/ReasonForm';
import { StatusBadge } from '../components/StatusBadge';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { applicationsApi } from '../features/applications/api';
import { recontestApi } from '../features/disbursement/api';

export function RecontestPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { run, busy } = useAction();
  const detail = useAsync(() => applicationsApi.detail(id), [id]);
  const app = detail.data?.data;

  if (detail.error) return <ErrorAlert error={detail.error} />;
  if (!app) return <p className="muted">Loading...</p>;
  const canStart = app.allowedActions.includes('START_RECONTEST');
  const canDecide = app.allowedActions.includes('DECIDE_RECONTEST');

  return (
    <>
      <PageHeader
        title={`Recontest - ${app.applicationNo}`}
        subtitle={app.applicant?.fullName}
        actions={<><StatusBadge status={app.status} /><Link to={`/applications/${id}`} className="btn btn--ghost btn--sm">Application detail</Link></>}
      />
      {app.rejectReason && <Alert kind="error">Rejection reason: {app.rejectReason}</Alert>}
      {!canStart && !canDecide && <Alert kind="info">A recontest is possible only for a rejected application, within the recontest period, started by a Sales Supervisor or Credit Analyst.</Alert>}
      {canStart && (
        <section className="card" aria-label="Start recontest">
          <h2 className="card__title">Start a recontest</h2>
          <ReasonForm
            id="recontest-reason"
            submitLabel="Start recontest"
            busy={busy}
            onSubmit={async (reason) => { const ok = await run(() => recontestApi.start(id, reason), 'Recontest started'); if (ok) detail.reload(); return ok; }}
          />
        </section>
      )}
      {canDecide && (
        <section className="card stack" aria-label="Recontest decision">
          <h2 className="card__title">Recontest decision</h2>
          <ReasonForm id="rc-accept" label="Note" submitLabel="Accept recontest" busy={busy} onSubmit={async (n) => { const ok = await run(() => recontestApi.decide(id, 'ACCEPT', n), 'Recontest accepted'); if (ok) navigate(`/applications/${id}`); return ok; }} />
          <ReasonForm id="rc-decline" label="Note" submitLabel="Decline recontest" danger busy={busy} onSubmit={async (n) => { const ok = await run(() => recontestApi.decide(id, 'DECLINE', n), 'Recontest declined'); if (ok) navigate(`/applications/${id}`); return ok; }} />
        </section>
      )}
    </>
  );
}
