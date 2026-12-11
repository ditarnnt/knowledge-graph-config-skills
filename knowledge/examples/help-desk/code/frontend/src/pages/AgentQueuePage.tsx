import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { OPEN_STATUSES } from '../api/types';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { Pagination } from '../components/Pagination';
import { useToast } from '../components/Toast';
import { ticketsApi } from '../features/tickets/api';
import { TicketTable } from '../features/tickets/TicketTable';
import { useAsync } from '../hooks/useAsync';

/** Agent: "Get next ticket" + the agent's own queue (API scopes AGENT lists to their assignments). */
export function AgentQueuePage() {
  const navigate = useNavigate();
  const { notify, notifyError } = useToast();
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const [pulling, setPulling] = useState(false);
  const queue = useAsync(
    () => ticketsApi.list({ page, pageSize: 10, sort: '-priority', status: showAll ? undefined : OPEN_STATUSES.join(',') }),
    [page, showAll],
  );

  async function getNext() {
    setPulling(true);
    try {
      const { ticket, claimed } = await ticketsApi.pullNext();
      if (!ticket) {
        notify('info', 'The queue is empty - nothing to pick up right now.');
        return;
      }
      notify('success', claimed ? `Claimed ${ticket.ticketNo}` : `Continue with ${ticket.ticketNo} (already assigned to you)`);
      navigate(`/tickets/${ticket.id}`);
    } catch (err) {
      notifyError(err); // e.g. CONFLICT when MAX_OPEN_TICKETS_PER_AGENT is reached
    } finally {
      setPulling(false);
    }
  }

  return (
    <>
      <PageHeader
        title="My queue"
        subtitle="Highest priority, oldest first"
        actions={
          <button type="button" className="btn btn--primary" onClick={getNext} disabled={pulling}>
            {pulling ? 'Finding…' : 'Get next ticket'}
          </button>
        }
      />
      <label className="checkbox">
        <input
          type="checkbox"
          checked={showAll}
          onChange={(e) => {
            setShowAll(e.target.checked);
            setPage(1);
          }}
        />{' '}
        Include resolved and closed tickets
      </label>
      <ErrorAlert error={queue.error} />
      <div className="card card--flush">
        <TicketTable tickets={queue.data?.data ?? []} loading={queue.loading} show={['requester']} />
        {queue.data && <Pagination {...queue.data.meta} onChange={setPage} />}
      </div>
    </>
  );
}
