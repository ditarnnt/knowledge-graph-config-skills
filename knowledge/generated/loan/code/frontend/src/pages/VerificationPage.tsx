/** Implements: TC-04, SC-06, LON-F12, LON-F13, LON-F14, API-26 */
import { Link, useParams } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useAsync } from '../hooks/useAsync';
import { applicationsApi } from '../features/applications/api';
import { verificationApi } from '../features/credit/api';
import { VerificationPanel } from '../features/credit/VerificationPanel';

export function VerificationPage() {
  const id = Number(useParams().id);
  const detail = useAsync(() => applicationsApi.detail(id), [id]);
  const view = useAsync(() => verificationApi.get(id), [id]);
  const reloadAll = () => { detail.reload(); view.reload(); };
  const error = detail.error ?? view.error;
  const app = detail.data?.data;

  if (error) return <ErrorAlert error={error} />;
  if (!app || !view.data) return <p className="muted">Loading...</p>;

  return (
    <>
      <PageHeader
        title={`Verification - ${app.applicationNo}`}
        subtitle={app.applicant?.fullName}
        actions={<><StatusBadge status={app.status} /><Link to={`/applications/${id}`} className="btn btn--ghost btn--sm">Application detail</Link></>}
      />
      <section className="card">
        <VerificationPanel applicationId={id} view={view.data.data} actions={app.allowedActions} onChanged={reloadAll} />
      </section>
    </>
  );
}
