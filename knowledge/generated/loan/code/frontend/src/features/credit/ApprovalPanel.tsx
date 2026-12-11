/** Implements: TC-04, SC-08, API-36, LON-F20, BRL-47, BRL-48 */
import type { AllowedAction } from '../../api/types';
import { Alert } from '../../components/Alert';
import { ReasonForm } from '../../components/ReasonForm';
import { useAction } from '../../hooks/useAction';
import { approvalApi } from './api';

interface ApprovalPanelProps {
  applicationId: number;
  actions: AllowedAction[];
  onDone: () => void;
}

export function ApprovalPanel({ applicationId, actions, onDone }: ApprovalPanelProps) {
  const { run, busy } = useAction();
  const canDecide = actions.includes('APPROVE');

  if (!canDecide) return <Alert kind="info">You cannot decide this application.</Alert>;

  const decide = async (decision: 'APPROVE' | 'REJECT' | 'RETURN', note: string, message: string) => {
    const ok = await run(() => approvalApi.decide(applicationId, decision, note), message);
    if (ok) onDone();
    return ok;
  };

  return (
    <section className="card stack" aria-label="Approval decision">
      <h2 className="card__title">Decision</h2>
      <div>
        <button type="button" className="btn btn--primary" disabled={busy} onClick={() => decide('APPROVE', '', 'Application approved')}>Approve</button>
      </div>
      <ReasonForm id="approval-reject" label="Note" submitLabel="Reject" danger busy={busy} onSubmit={(n) => decide('REJECT', n, 'Application rejected')} />
      <ReasonForm id="approval-return" label="Note" submitLabel="Return for clarification" busy={busy} onSubmit={(n) => decide('RETURN', n, 'Returned to credit assessment')} />
    </section>
  );
}
