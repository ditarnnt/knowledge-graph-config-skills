/** Implements: TC-02, SC-03, LON-F04, LON-F05, LON-F06, API-10, API-11 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useAsync } from '../hooks/useAsync';
import { applicationsApi } from '../features/applications/api';
import { ApplicationForm } from '../features/applications/ApplicationForm';
import { DocumentsPanel } from '../features/applications/DocumentsPanel';

/** /applications/new creates a Draft and redirects to /applications/:id/edit. */
export function ApplicationFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const created = useRef(false);
  const [createError, setCreateError] = useState<unknown>();

  useEffect(() => {
    if (id || created.current) return;
    created.current = true;
    applicationsApi.create().then(
      ({ data }) => navigate(`/applications/${data.id}/edit`, { replace: true }),
      (err: unknown) => setCreateError(err),
    );
  }, [id, navigate]);

  if (!id) return createError ? <ErrorAlert error={createError} /> : <p className="muted">Creating a draft...</p>;
  return <EditApplication applicationId={Number(id)} />;
}

function EditApplication({ applicationId }: { applicationId: number }) {
  const navigate = useNavigate();
  const detail = useAsync(() => applicationsApi.detail(applicationId), [applicationId]);
  const app = detail.data?.data;

  if (detail.error) return <ErrorAlert error={detail.error} />;
  if (!app) return <p className="muted">Loading...</p>;

  return (
    <>
      <PageHeader
        title={`Application ${app.applicationNo}`}
        subtitle="Fleksi Aktif - New Booking - Corporate Client"
        actions={<StatusBadge status={app.status} />}
      />
      <div className="detail-grid">
        <section className="card">
          <h2 className="card__title">Applicant and request</h2>
          <ApplicationForm key={app.updatedAt} detail={app} onSaved={detail.reload} onSubmitted={() => navigate(`/applications/${app.id}`)} />
        </section>
        <section className="card">
          <h2 className="card__title">Documents</h2>
          <DocumentsPanel applicationId={app.id} canUpload={app.allowedActions.includes('UPLOAD_DOCUMENT')} />
        </section>
      </div>
    </>
  );
}
