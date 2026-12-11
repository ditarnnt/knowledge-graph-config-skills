/** Implements: TC-03, SC-05, API-24, API-25, LON-F10, BRL-30 */
import { useRef, useState } from 'react';
import { ReasonForm } from '../../components/ReasonForm';
import { useAction } from '../../hooks/useAction';
import { applicationsApi } from './api';

export function EddPanel({ applicationId, onChanged }: { applicationId: number; onChanged: () => void }) {
  const { run, busy } = useAction();
  const input = useRef<HTMLInputElement>(null);
  const [uploaded, setUploaded] = useState(0);

  async function upload() {
    const file = input.current?.files?.[0];
    if (!file) return;
    if (await run(() => applicationsApi.uploadEdd(applicationId, file), 'EDD document uploaded')) {
      setUploaded((n) => n + 1);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="card stack" aria-label="EDD task">
      <h3 className="card__title">Enhanced due diligence (EDD)</h3>
      <div className="upload">
        <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png" aria-label="EDD document" />
        <button type="button" className="btn btn--secondary" disabled={busy} onClick={upload}>Upload EDD document</button>
        {uploaded > 0 && <span className="tag tag--ok">{uploaded} uploaded</span>}
      </div>
      <ReasonForm
        id="edd-note"
        label="Completion note"
        required={false}
        submitLabel="Complete EDD"
        busy={busy}
        onSubmit={async (note) => {
          const ok = await run(() => applicationsApi.completeEdd(applicationId, note), 'EDD completed');
          if (ok) onChanged();
          return ok;
        }}
      />
    </div>
  );
}
