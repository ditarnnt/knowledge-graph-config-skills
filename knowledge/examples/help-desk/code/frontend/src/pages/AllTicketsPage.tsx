import { useSearchParams } from 'react-router-dom';
import { saveBlob } from '../api/client';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { Pagination } from '../components/Pagination';
import { useToast } from '../components/Toast';
import { adminApi } from '../features/admin/api';
import { ticketsApi, type TicketQuery } from '../features/tickets/api';
import { TicketFilters, type TicketFilterValues } from '../features/tickets/TicketFilters';
import { TicketTable } from '../features/tickets/TicketTable';
import { useAsync } from '../hooks/useAsync';

/** Filters live in the URL (?q=&status=&page=...) so a filtered view can be bookmarked/shared. */
function readFilters(params: URLSearchParams): TicketFilterValues {
  return {
    q: params.get('q') ?? '',
    status: params.get('status') ?? '',
    priority: params.get('priority') ?? '',
    categoryId: params.get('categoryId') ?? '',
    assigneeId: params.get('assigneeId') ?? '',
    unassigned: params.get('unassigned') === 'true',
    overdue: params.get('overdue') === 'true',
    sort: params.get('sort') ?? '-createdAt',
  };
}

function toQuery(f: TicketFilterValues): TicketQuery {
  return {
    q: f.q || undefined,
    status: f.status || undefined,
    priority: f.priority || undefined,
    categoryId: f.categoryId ? Number(f.categoryId) : undefined,
    assigneeId: f.assigneeId ? Number(f.assigneeId) : undefined,
    unassigned: f.unassigned || undefined,
    overdue: f.overdue || undefined,
    sort: f.sort,
  };
}

/** Supervisor / admin: all tickets with search, filters, sort, pagination and CSV export. */
export function AllTicketsPage() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const page = Number(params.get('page') ?? '1') || 1;
  const { notifyError } = useToast();

  const categories = useAsync(() => adminApi.categories(), []);
  const agents = useAsync(() => adminApi.users({ role: 'AGENT', pageSize: 100 }), []);
  const list = useAsync(() => ticketsApi.list({ ...toQuery(filters), page, pageSize: 20 }), [params.toString()]);

  function update(next: TicketFilterValues, nextPage = 1) {
    const out = new URLSearchParams();
    Object.entries({ ...next, page: nextPage > 1 ? String(nextPage) : '' }).forEach(([k, v]) => {
      if (v !== '' && v !== false) out.set(k, String(v));
    });
    setParams(out, { replace: true });
  }

  async function exportCsv() {
    try {
      const { blob, fileName } = await ticketsApi.exportCsv(toQuery(filters));
      saveBlob(blob, fileName);
    } catch (err) {
      notifyError(err);
    }
  }

  return (
    <>
      <PageHeader
        title="All tickets"
        subtitle={list.data ? `${list.data.meta.total} tickets match` : 'Loading…'}
        actions={
          <button type="button" className="btn btn--secondary" onClick={exportCsv}>
            Export CSV
          </button>
        }
      />
      <TicketFilters values={filters} onChange={(v) => update(v)} categories={categories.data} agents={agents.data?.data ?? []} />
      <ErrorAlert error={list.error} />
      <div className="card card--flush">
        <TicketTable tickets={list.data?.data ?? []} loading={list.loading} />
        {list.data && <Pagination {...list.data.meta} onChange={(p) => update(filters, p)} />}
      </div>
    </>
  );
}
