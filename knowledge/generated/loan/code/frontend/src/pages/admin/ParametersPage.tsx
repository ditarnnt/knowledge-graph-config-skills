/** Implements: TC-06, SC-14, LON-F30, LON-F34, API-51, API-52, API-53, API-55, API-64 */
import { ErrorAlert } from '../../components/Alert';
import { PageHeader } from '../../components/PageHeader';
import { useAction } from '../../hooks/useAction';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import { parametersApi } from '../../features/admin/api';
import { CopItems } from '../../features/admin/CopItems';
import { ParameterRow } from '../../features/admin/ParameterRow';
import { StrategyTable } from '../../features/admin/StrategyTable';

export function ParametersPage() {
  const params = useAsync(() => parametersApi.list(), []);
  const strategy = useAsync(() => parametersApi.strategy(), []);
  const cop = useAsync(() => parametersApi.copItems(), []);
  const { run, busy } = useAction();
  const { notify } = useToast();
  const error = params.error ?? strategy.error ?? cop.error;

  return (
    <>
      <PageHeader
        title="Business parameters"
        subtitle="Changes apply to new decisions only and are written to the audit log."
        actions={
          <button
            type="button"
            className="btn btn--secondary"
            disabled={busy}
            onClick={async () => {
              await run(async () => {
                const { data } = await parametersApi.runDailyJob();
                notify('info', `Daily job: ${data.expiredOffers} offer(s) expired, ${data.snapshots} report snapshot(s)`);
              });
            }}
          >
            Run daily job now
          </button>
        }
      />
      <ErrorAlert error={error} />
      <ul className="params" aria-label="Parameters">
        {(params.data?.data ?? []).map((p) => (
          <ParameterRow key={`${p.key}-${p.updatedAt}`} item={p} onSaved={params.reload} />
        ))}
      </ul>
      <section className="card"><h2 className="card__title">Verification strategy</h2><StrategyTable rows={strategy.data?.data ?? []} onSaved={strategy.reload} /></section>
      <section className="card"><h2 className="card__title">Pre-disbursement checklist items</h2><CopItems rows={cop.data?.data ?? []} onSaved={cop.reload} /></section>
    </>
  );
}
