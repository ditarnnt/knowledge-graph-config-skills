/** Implements: TC-03, SC-05, API-15, LON-F37, BRL-75 */
import { ErrorAlert } from '../../components/Alert';
import { StatusBadge } from '../../components/StatusBadge';
import { useAsync } from '../../hooks/useAsync';
import { formatDateTime } from '../../utils/format';
import { applicationsApi } from './api';

export function TimelinePanel({ applicationId, refreshKey }: { applicationId: number; refreshKey: number }) {
  const history = useAsync(() => applicationsApi.history(applicationId), [applicationId, refreshKey]);
  if (history.error) return <ErrorAlert error={history.error} />;
  return (
    <ol className="timeline" aria-label="Status timeline">
      {(history.data?.data ?? []).map((h) => (
        <li key={h.id} className="timeline__item">
          <span className="timeline__dot" aria-hidden="true" />
          <div>
            <div className="timeline__title">
              {h.fromStatus ? <><StatusBadge status={h.fromStatus} /> to </> : 'Created as '}
              <StatusBadge status={h.toStatus} />
            </div>
            <div className="cell-sub">{h.actorName ?? 'System'} - {formatDateTime(h.createdAt)}</div>
            {h.remarks && <p className="timeline__remarks">{h.remarks}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
