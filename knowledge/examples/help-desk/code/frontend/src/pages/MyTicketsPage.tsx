import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { Pagination } from '../components/Pagination';
import { ticketsApi } from '../features/tickets/api';
import { TicketFilters, type TicketFilterValues } from '../features/tickets/TicketFilters';
import { TicketTable } from '../features/tickets/TicketTable';
import { useAsync } from '../hooks/useAsync';

const INITIAL: TicketFilterValues = { q: '', status: '', priority: '', categoryId: '', assigneeId: '', unassigned: false, overdue: false, sort: '-createdAt' };

/** Requester: own tickets (the API scopes the list to the caller automatically). */
export function MyTicketsPage() {
  const [filters, setFilters] = useState(INITIAL);
  const [page, setPage] = useState(1);
  const list = useAsync(
    () =>
      ticketsApi.list({
        page,
        pageSize: 10,
        sort: filters.sort,
        q: filters.q || undefined,
        status: filters.status || undefined,
        priority: filters.priority || undefined,
        overdue: filters.overdue || undefined,
      }),
    [page, JSON.stringify(filters)],
  );

  return (
    <>
      <PageHeader
        title="My tickets"
        subtitle="Requests you have raised with the IT help-desk"
        actions={
          <Link to="/tickets/new" className="btn btn--primary">
            + New ticket
          </Link>
        }
      />
      <TicketFilters
        values={filters}
        onChange={(v) => {
          setFilters(v);
          setPage(1);
        }}
      />
      <ErrorAlert error={list.error} />
      <div className="card card--flush">
        <TicketTable tickets={list.data?.data ?? []} loading={list.loading} show={['assignee']} />
        {list.data && <Pagination {...list.data.meta} onChange={setPage} />}
      </div>
    </>
  );
}
