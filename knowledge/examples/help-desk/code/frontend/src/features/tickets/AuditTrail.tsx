import type { AuditEvent } from '../../api/types';
import { ErrorAlert } from '../../components/Alert';
import { useAsync } from '../../hooks/useAsync';
import { formatDateTime, humanize } from '../../utils/format';
import { ticketsApi } from './api';

/** Read-only timeline of a ticket's audit events (GET /tickets/:id/history). */
export function AuditTrail({ ticketId, refreshKey }: { ticketId: number; refreshKey: number }) {
  const history = useAsync(() => ticketsApi.history(ticketId), [ticketId, refreshKey]);
  return (
    <div>
      <ErrorAlert error={history.error} />
      <ol className="timeline">
        {history.data?.map((e: AuditEvent) => (
          <li key={e.id} className="timeline__item">
            <div className="timeline__dot" aria-hidden="true" />
            <div>
              <div className="timeline__title">
                {humanize(e.action)}
                {e.fromStatus !== e.toStatus && e.toStatus && (
                  <span className="muted">
                    {' '}
                    {e.fromStatus ? `${humanize(e.fromStatus)} → ` : ''}
                    {humanize(e.toStatus)}
                  </span>
                )}
              </div>
              <div className="cell-sub">
                {e.actorName ?? 'System'} · {formatDateTime(e.createdAt)}
              </div>
              {e.remarks && <p className="timeline__remarks">{e.remarks}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
