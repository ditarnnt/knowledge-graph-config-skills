/** Implements: TC-04, SC-08, LON-F18, LON-F19, LON-F20, API-11, API-20, API-26, API-30 */
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { Details } from '../components/Details';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useAsync } from '../hooks/useAsync';
import { applicationsApi } from '../features/applications/api';
import { creditApi, verificationApi } from '../features/credit/api';
import { ApprovalPanel } from '../features/credit/ApprovalPanel';
import { formatIdr, humanize } from '../utils/format';

export function ApprovalPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const detail = useAsync(() => applicationsApi.detail(id), [id]);
  const credit = useAsync(() => creditApi.get(id), [id]);
  const checks = useAsync(() => applicationsApi.checks(id), [id]);
  const verification = useAsync(() => verificationApi.get(id), [id]);
  const error = detail.error ?? credit.error ?? checks.error ?? verification.error;
  const app = detail.data?.data;
  const c = credit.data?.data;
  const k = checks.data?.data;
  const v = verification.data?.data;

  if (error) return <ErrorAlert error={error} />;
  if (!app || !c || !k || !v) return <p className="muted">Loading...</p>;
  const a = app.applicant ?? {};
  const hits = k.checks.filter((x) => x.result === 'HIT');

  return (
    <>
      <PageHeader
        title={`Approval - ${app.applicationNo}`}
        subtitle={a.fullName}
        actions={<><StatusBadge status={app.status} /><Link to={`/applications/${id}`} className="btn btn--ghost btn--sm">Application detail</Link></>}
      />
      <div className="grid-2">
        <section className="card">
          <h2 className="card__title">Case summary</h2>
          <Details
            items={[
              ['Applicant', a.fullName],
              ['Amount / tenor', `${formatIdr(c.structure.amount)} / ${c.structure.tenorMonths} months`],
              ['Monthly instalment', formatIdr(c.instalment)],
              ['Monthly income', formatIdr(a.monthlyIncome)],
              ['Monthly obligations', formatIdr(a.monthlyObligations)],
            ]}
          />
        </section>
        <section className="card">
          <h2 className="card__title">Checks, verification and score</h2>
          <Details
            items={[
              ['Adverse results', hits.length === 0 ? 'None' : hits.map((h) => `${humanize(h.checkType)} (${h.hitDecision ? humanize(h.hitDecision) : 'undecided'})`).join(', ')],
              ['Verification', v.overallResult ? humanize(v.overallResult) : '-'],
              ['Score / band', `${c.score ?? '-'} / ${c.riskBand ?? '-'}`],
              ['Approval tier', c.tier ?? '-'],
            ]}
          />
        </section>
      </div>
      {app.status === 'APPROVAL' && <ApprovalPanel applicationId={id} actions={app.allowedActions} onDone={() => navigate(`/applications/${id}`)} />}
    </>
  );
}
