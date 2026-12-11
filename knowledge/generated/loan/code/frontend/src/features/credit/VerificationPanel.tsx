/** Implements: TC-04, SC-06, API-26, API-27, API-28, API-29, LON-F12, LON-F13, LON-F14, BRL-33, BRL-34, BRL-35 */
import { useState } from 'react';
import type { AllowedAction, VerificationItem, VerificationResult, VerificationType, VerificationView } from '../../api/types';
import { Alert } from '../../components/Alert';
import { FormField } from '../../components/FormField';
import { ReasonForm } from '../../components/ReasonForm';
import { StatusBadge } from '../../components/StatusBadge';
import { Table } from '../../components/Table';
import { useAction } from '../../hooks/useAction';
import { formatDateTime, humanize } from '../../utils/format';
import { verificationApi } from './api';

interface VerificationPanelProps {
  applicationId: number;
  view: VerificationView;
  actions: AllowedAction[];
  onChanged: () => void;
}

const OPTIONAL_TYPES: VerificationType[] = ['SITE', 'OTHER'];

function RecordRow({ item, applicationId, onChanged }: { item: VerificationItem; applicationId: number; onChanged: () => void }) {
  const [result, setResult] = useState<VerificationResult>(item.result ?? 'PASSED');
  const [note, setNote] = useState(item.note ?? '');
  const { run, busy } = useAction();
  const needsNote = result !== 'PASSED';

  async function save() {
    if (needsNote && !note.trim()) return;
    if (await run(() => verificationApi.record(applicationId, item.verificationType, result, note.trim()), 'Result saved')) onChanged();
  }

  return (
    <div className="inline-form">
      <FormField label="Result" htmlFor={`res-${item.id}`}>
        <select id={`res-${item.id}`} className="input" value={result} onChange={(e) => setResult(e.target.value as VerificationResult)}>
          <option value="PASSED">Passed</option>
          <option value="FAILED">Failed</option>
          <option value="INCONCLUSIVE">Inconclusive</option>
        </select>
      </FormField>
      <FormField label="Note" htmlFor={`note-${item.id}`} error={needsNote && !note.trim() ? 'Required for Failed / Inconclusive' : undefined}>
        <input id={`note-${item.id}`} className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </FormField>
      <button type="button" className="btn btn--secondary btn--sm" disabled={busy || (needsNote && !note.trim())} onClick={save}>Save result</button>
    </div>
  );
}

export function VerificationPanel({ applicationId, view, actions, onChanged }: VerificationPanelProps) {
  const { run, busy } = useAction();
  const canRecord = actions.includes('RECORD_VERIFICATION');
  const canAdd = actions.includes('ADD_OPTIONAL_VERIFICATION');
  const canFinalise = actions.includes('FINALISE_VERIFICATION');
  const [optional, setOptional] = useState<VerificationType>('SITE');

  async function add() {
    if (await run(() => verificationApi.addOptional(applicationId, optional), 'Optional verification added')) onChanged();
  }

  return (
    <div className="stack">
      <p>
        Overall result: {view.overallResult ? <StatusBadge status={view.overallResult} /> : <span className="muted">not decided yet</span>}
      </p>
      {view.overallResult === 'REFER' && (
        <Alert kind="warning">Referred to the Credit Analyst{view.referReason ? `: ${view.referReason}` : ''}.</Alert>
      )}
      <Table
        caption="Verification tasks"
        rows={view.items}
        rowKey={(i) => i.id}
        columns={[
          { key: 'type', header: 'Type', render: (i) => humanize(i.verificationType) },
          { key: 'req', header: 'Required', render: (i) => humanize(i.requirement) },
          { key: 'result', header: 'Result', render: (i) => (i.result ? <StatusBadge status={i.result} /> : <span className="muted">Pending</span>) },
          { key: 'by', header: 'Verifier', render: (i) => i.verifierName ?? '-' },
          { key: 'at', header: 'Time', render: (i) => formatDateTime(i.recordedAt) },
          { key: 'note', header: 'Note', render: (i) => i.note ?? '' },
        ]}
      />
      {canRecord && (
        <div className="card stack">
          <h3 className="card__title">Record or correct a result</h3>
          {view.items.map((i) => (
            <div key={i.id}>
              <strong>{humanize(i.verificationType)}</strong>
              <RecordRow item={i} applicationId={applicationId} onChanged={onChanged} />
            </div>
          ))}
        </div>
      )}
      {canAdd && (
        <div className="inline-form">
          <FormField label="Add optional type" htmlFor="optional-type">
            <select id="optional-type" className="input" value={optional} onChange={(e) => setOptional(e.target.value as VerificationType)}>
              {OPTIONAL_TYPES.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}
            </select>
          </FormField>
          <button type="button" className="btn btn--secondary" disabled={busy} onClick={add}>Add optional type</button>
        </div>
      )}
      {canFinalise && (
        <div className="card stack">
          <h3 className="card__title">Final result (Credit Analyst)</h3>
          <ReasonForm id="final-verified" submitLabel="Verified" busy={busy} onSubmit={async (r) => { const ok = await run(() => verificationApi.finalise(applicationId, 'VERIFIED', r), 'Final result: Verified'); if (ok) onChanged(); return ok; }} />
          <ReasonForm id="final-not" submitLabel="Not verified" danger busy={busy} onSubmit={async (r) => { const ok = await run(() => verificationApi.finalise(applicationId, 'NOT_VERIFIED', r), 'Final result: Not verified'); if (ok) onChanged(); return ok; }} />
        </div>
      )}
    </div>
  );
}
