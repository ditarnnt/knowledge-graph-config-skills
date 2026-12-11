/** Implements: TC-05, SC-11, LON-F25, LON-F26, LON-F27, API-41, API-42, API-43, BRL-58 */
import { Link, useParams } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { Details } from '../components/Details';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { applicationsApi } from '../features/applications/api';
import { disbursementApi } from '../features/disbursement/api';
import { CopChecklist } from '../features/disbursement/CopChecklist';
import { RequirementsPanel } from '../features/disbursement/RequirementsPanel';
import { formatDateTime, formatIdr } from '../utils/format';

export function DisbursementPage() {
  const id = Number(useParams().id);
  const { run, busy } = useAction();
  const detail = useAsync(() => applicationsApi.detail(id), [id]);
  const view = useAsync(() => disbursementApi.get(id), [id]);
  const reloadAll = () => { detail.reload(); view.reload(); };
  const error = detail.error ?? view.error;
  const app = detail.data?.data;
  const d = view.data?.data;

  if (error) return <ErrorAlert error={error} />;
  if (!app || !d) return <p className="muted">Loading...</p>;
  const canTick = app.allowedActions.includes('TICK_COP');
  const canDisburse = app.allowedActions.includes('DISBURSE');

  return (
    <>
      <PageHeader
        title={`Disbursement - ${app.applicationNo}`}
        subtitle={app.applicant?.fullName}
        actions={<><StatusBadge status={app.status} /><Link to={`/applications/${id}`} className="btn btn--ghost btn--sm">Application detail</Link></>}
      />
      <RequirementsPanel view={d} />
      <CopChecklist view={d} canTick={canTick} busy={busy} onTick={async (itemId) => { if (await run(() => disbursementApi.tick(id, itemId))) reloadAll(); }} />
      {canDisburse && (
        <div>
          <button
            type="button"
            className="btn btn--primary"
            disabled={busy || !d.allMet}
            onClick={async () => { if (await run(() => disbursementApi.disburse(id), 'Loan disbursed')) reloadAll(); }}
          >
            Disburse
          </button>
        </div>
      )}
      {d.disbursement && (
        <section className="card" aria-label="Disbursement result">
          <h2 className="card__title">Disbursed</h2>
          <Details
            items={[
              ['Loan account', <span key="a" className="mono">{d.disbursement.loanAccountNo}</span>],
              ['CEMTEX reference', <span key="c" className="mono">{d.disbursement.cemtexRef}</span>],
              ['Amount / tenor', `${formatIdr(d.disbursement.amount)} / ${d.disbursement.tenorMonths} months`],
              ['Disbursed at', formatDateTime(d.disbursement.disbursedAt)],
            ]}
          />
        </section>
      )}
    </>
  );
}
