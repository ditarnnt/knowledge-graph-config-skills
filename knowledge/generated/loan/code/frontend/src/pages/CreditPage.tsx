/** Implements: TC-04, SC-07, LON-F14, LON-F15, LON-F16, LON-F17, LON-F18, LON-F19, API-30 */
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Alert, ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { ReasonForm } from '../components/ReasonForm';
import { StatusBadge } from '../components/StatusBadge';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { applicationsApi } from '../features/applications/api';
import { creditApi } from '../features/credit/api';
import { LimitPanel } from '../features/credit/LimitPanel';
import { ScorePanel } from '../features/credit/ScorePanel';
import { StructurePanel } from '../features/credit/StructurePanel';
import { TobPanel } from '../features/credit/TobPanel';

export function CreditPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { run, busy } = useAction();
  const detail = useAsync(() => applicationsApi.detail(id), [id]);
  const credit = useAsync(() => creditApi.get(id), [id]);
  const reloadAll = () => { detail.reload(); credit.reload(); };
  const error = detail.error ?? credit.error;
  const app = detail.data?.data;
  const view = credit.data?.data;

  if (error) return <ErrorAlert error={error} />;
  if (!app || !view) return <p className="muted">Loading...</p>;
  const can = (a: string) => app.allowedActions.includes(a as never);

  return (
    <>
      <PageHeader
        title={`Credit assessment - ${app.applicationNo}`}
        subtitle={app.applicant?.fullName}
        actions={<><StatusBadge status={app.status} /><Link to={`/applications/${id}`} className="btn btn--ghost btn--sm">Application detail</Link></>}
      />
      {view.blockers.length > 0 && (
        <Alert kind="warning">
          <strong>Cannot send to approval yet</strong>
          <ul className="alert__details">{view.blockers.map((b) => <li key={b}>{b}</li>)}</ul>
        </Alert>
      )}
      <TobPanel credit={view} />
      <div className="grid-2">
        <LimitPanel
          credit={view}
          canAdjust={can('ADJUST_LIMIT')}
          busy={busy}
          onAdjust={async (limit, reason) => { const ok = await run(() => creditApi.adjustLimit(id, limit, reason), 'Limit adjusted'); if (ok) reloadAll(); return ok; }}
        />
        <StructurePanel
          credit={view}
          canAdjust={can('ADJUST_STRUCTURE')}
          busy={busy}
          onAdjust={async (amount, tenor, reason) => { const ok = await run(() => creditApi.adjustStructure(id, amount, tenor, reason), 'Structure adjusted'); if (ok) reloadAll(); return ok; }}
        />
      </div>
      <ScorePanel credit={view} canRetry={can('RETRY_SCORE')} busy={busy} onRetry={async () => { if (await run(() => creditApi.retryScore(id), 'Score requested again')) reloadAll(); }} />
      {can('SEND_TO_APPROVAL') && (
        <section className="card stack" aria-label="Decision">
          <h2 className="card__title">Decision</h2>
          <div className="button-row">
            <button
              type="button"
              className="btn btn--primary"
              disabled={busy || !view.canSendToApproval}
              onClick={async () => { if (await run(() => creditApi.sendToApproval(id), 'Sent to approval')) navigate(`/applications/${id}`); }}
            >
              Send to approval
            </button>
          </div>
          {can('REJECT_CREDIT') && (
            <ReasonForm
              id="credit-reject"
              submitLabel="Reject"
              danger
              busy={busy}
              onSubmit={async (reason) => { const ok = await run(() => creditApi.reject(id, reason), 'Application rejected'); if (ok) navigate(`/applications/${id}`); return ok; }}
            />
          )}
        </section>
      )}
    </>
  );
}
