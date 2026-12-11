import { Link } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { dashboardApi } from '../features/dashboard/api';
import { useAsync } from '../hooks/useAsync';
import { formatDateTime } from '../utils/format';

export function DashboardPage() {
  const summary = useAsync(() => dashboardApi.summary(), []);
  const data = summary.data;
  const maxStatus = Math.max(1, ...(data?.byStatus.map((s) => s.count) ?? [1]));

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={data ? `Updated ${formatDateTime(data.generatedAt)}` : 'Loading…'}
        actions={
          <button type="button" className="btn btn--ghost" onClick={summary.reload}>
            Refresh
          </button>
        }
      />
      <ErrorAlert error={summary.error} />
      {data && (
        <>
          <div className="kpis">
            <Link to="/tickets" className="kpi card">
              <span className="kpi__label">All tickets</span>
              <span className="kpi__value">{data.totals.all}</span>
            </Link>
            <Link to="/tickets?status=NEW,ASSIGNED,IN_PROGRESS,ON_HOLD,REOPENED" className="kpi card">
              <span className="kpi__label">Active</span>
              <span className="kpi__value">{data.totals.active}</span>
            </Link>
            <Link to="/tickets?unassigned=true&status=NEW" className="kpi card">
              <span className="kpi__label">Unassigned</span>
              <span className="kpi__value">{data.totals.unassigned}</span>
            </Link>
            <Link to="/tickets?overdue=true" className="kpi card kpi--danger">
              <span className="kpi__label">Overdue (SLA)</span>
              <span className="kpi__value">{data.totals.overdue}</span>
            </Link>
          </div>

          <div className="grid-2">
            <section className="card">
              <h2 className="card__title">By status</h2>
              <ul className="bars">
                {data.byStatus.map((s) => (
                  <li key={s.status} className="bars__row">
                    <span className="bars__label">
                      <StatusBadge status={s.status} />
                    </span>
                    <span className="bars__track">
                      <span className={`bars__fill bars__fill--${s.status.toLowerCase()}`} style={{ width: `${(s.count / maxStatus) * 100}%` }} />
                    </span>
                    <span className="bars__value">{s.count}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card">
              <h2 className="card__title">By category</h2>
              <table className="table table--compact">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th className="num">Active</th>
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byCategory.map((c) => (
                    <tr key={c.categoryId}>
                      <td>{c.categoryName}</td>
                      <td className="num">{c.open}</td>
                      <td className="num">{c.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h2 className="card__title card__title--spaced">Agent workload</h2>
              <table className="table table--compact">
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th className="num">Open tickets</th>
                  </tr>
                </thead>
                <tbody>
                  {data.agentWorkload.map((a) => (
                    <tr key={a.agentId}>
                      <td>{a.agentName}</td>
                      <td className="num">{a.openCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        </>
      )}
    </>
  );
}
