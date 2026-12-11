/** Implements: TC-04, SC-09, LON-F21, LON-F23, LON-F24, API-37, API-38 */
import { Link, useParams } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { useAsync } from '../hooks/useAsync';
import { lettersApi } from '../features/letters/api';
import { LetterReviewPanel } from '../features/letters/LetterReviewPanel';
import { LetterView } from '../features/letters/LetterView';

export function LettersPage() {
  const id = Number(useParams().id);
  const letters = useAsync(() => lettersApi.list(id), [id]);

  if (letters.error) return <ErrorAlert error={letters.error} />;
  const rows = letters.data?.data ?? [];

  return (
    <>
      <PageHeader
        title="Letters"
        subtitle="SKK, PK and insurance order letters. Each review is a two-step check (officer, then team leader)."
        actions={<Link to={`/applications/${id}`} className="btn btn--ghost btn--sm">Application detail</Link>}
      />
      {letters.loading && rows.length === 0 && <p className="muted">Loading...</p>}
      {!letters.loading && rows.length === 0 && <div className="card empty-state">No letters generated yet.</div>}
      {rows.map((letter) => (
        <LetterView key={letter.id} letter={letter}>
          <LetterReviewPanel letter={letter} onDone={letters.reload} />
        </LetterView>
      ))}
    </>
  );
}
