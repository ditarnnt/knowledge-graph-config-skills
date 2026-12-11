/** Implements: TC-03, SC-05, API-14, LON-F07, BRL-20 */
import type { AllowedAction } from '../../api/types';
import { ReasonForm } from '../../components/ReasonForm';
import { useAction } from '../../hooks/useAction';
import { applicationsApi } from './api';

export function ReviewPanel({ applicationId, actions, onChanged }: { applicationId: number; actions: AllowedAction[]; onChanged: () => void }) {
  const { run, busy } = useAction();
  if (!actions.includes('REVIEW_FORWARD') && !actions.includes('REVIEW_RETURN')) return null;

  async function forward() {
    if (await run(() => applicationsApi.review(applicationId, 'FORWARD'), 'Forwarded to data checking')) onChanged();
  }

  return (
    <div className="card stack" aria-label="Supervisor review">
      <h3 className="card__title">Supervisor review</h3>
      <div>
        <button type="button" className="btn btn--primary" disabled={busy} onClick={forward}>Forward</button>
      </div>
      <ReasonForm
        id="return-reason"
        submitLabel="Return"
        danger
        busy={busy}
        onSubmit={async (reason) => {
          const ok = await run(() => applicationsApi.review(applicationId, 'RETURN', reason), 'Returned to the Sales Officer');
          if (ok) onChanged();
          return ok;
        }}
      />
    </div>
  );
}
