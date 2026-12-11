/** Implements: TC-03, SC-05, API-20, API-21, API-22, API-23, LON-F08, LON-F09, BRL-24, BRL-26 */
import { useState } from 'react';
import type { AllowedAction, CheckRow, ChecksView } from '../../api/types';
import { Alert } from '../../components/Alert';
import { ReasonForm } from '../../components/ReasonForm';
import { StatusBadge } from '../../components/StatusBadge';
import { Table } from '../../components/Table';
import { useAction } from '../../hooks/useAction';
import { formatDateTime, humanize } from '../../utils/format';
import { applicationsApi } from './api';

interface ChecksPanelProps {
  applicationId: number;
  view: ChecksView;
  actions: AllowedAction[];
  onChanged: () => void;
}

export function ChecksPanel({ applicationId, view, actions, onChanged }: ChecksPanelProps) {
  const { run, busy } = useAction();
  const [deciding, setDeciding] = useState<CheckRow>();
  const canRetry = actions.includes('RETRY_CHECK');
  const canDecide = actions.includes('DECIDE_HIT');
  const canReject = actions.includes('REJECT_CHECK');

  async function retry(c: CheckRow) {
    if (await run(() => applicationsApi.retryCheck(applicationId, c.checkType), `${humanize(c.checkType)} re-run`)) onChanged();
  }

  async function decide(decision: 'PROCEED' | 'REJECT', reason: string) {
    if (!deciding) return false;
    const ok = await run(() => applicationsApi.decideHit(applicationId, deciding.checkType, decision, reason), 'Decision recorded');
    if (ok) {
      setDeciding(undefined);
      onChanged();
    }
    return ok;
  }

  return (
    <div className="stack">
      {view.adverseFlag && <Alert kind="warning">Adverse result: at least one check returned a Hit.</Alert>}
      <Table
        caption="Check results"
        rows={view.checks}
        rowKey={(c) => c.id}
        columns={[
          { key: 'check', header: 'Check', render: (c) => humanize(c.checkType) },
          { key: 'result', header: 'Result', render: (c) => <StatusBadge status={c.result} /> },
          { key: 'time', header: 'Time', render: (c) => formatDateTime(c.checkedAt) },
          { key: 'ref', header: 'Reference', render: (c) => <span className="mono">{c.reference ?? '-'}</span> },
          { key: 'msg', header: 'Message', render: (c) => c.message ?? '-' },
          {
            key: 'decision',
            header: 'Decision',
            render: (c) => (c.hitDecision ? <><StatusBadge status={c.hitDecision} /> <span className="cell-sub">{c.hitReason}</span></> : ''),
          },
          {
            key: 'actions',
            header: '',
            render: (c) => (
              <span className="button-row">
                {c.result === 'ERROR' && canRetry && (
                  <button type="button" className="btn btn--secondary btn--sm" disabled={busy || c.retriesLeft <= 0} onClick={() => retry(c)}>
                    Retry ({c.retriesLeft} left)
                  </button>
                )}
                {c.result === 'HIT' && canDecide && !c.hitDecision && (
                  <button type="button" className="btn btn--secondary btn--sm" onClick={() => setDeciding(c)}>Decide</button>
                )}
              </span>
            ),
          },
        ]}
      />
      {view.eddRequired && (
        <Alert kind="info">EDD required ({view.eddCompleted ? 'completed' : 'not yet completed'}). The Hit decision is possible after EDD is complete.</Alert>
      )}
      {deciding && (
        <div className="card stack" aria-label="Hit decision">
          <h3 className="card__title">Hit decision - {humanize(deciding.checkType)}</h3>
          <ReasonForm id="hit-proceed" submitLabel="Proceed" busy={busy} onSubmit={(r) => decide('PROCEED', r)} />
          <ReasonForm id="hit-reject" submitLabel="Reject application" danger busy={busy} onSubmit={(r) => decide('REJECT', r)} />
          <div><button type="button" className="btn btn--ghost btn--sm" onClick={() => setDeciding(undefined)}>Cancel</button></div>
        </div>
      )}
      {canReject && (
        <div className="card">
          <h3 className="card__title">Reject at data check</h3>
          <p className="muted">Allowed when a Hit exists or a check stays in Error after the retry limit.</p>
          <ReasonForm
            id="reject-check"
            submitLabel="Reject application"
            danger
            busy={busy}
            onSubmit={async (r) => {
              const ok = await run(() => applicationsApi.rejectAtCheck(applicationId, r), 'Application rejected');
              if (ok) onChanged();
              return ok;
            }}
          />
        </div>
      )}
    </div>
  );
}
