/** Implements: TC-02, SC-02, API-06, API-08, LON-F02, BRL-05, BRL-06, BRL-07 */
import { useRef, useState } from 'react';
import { saveBlob } from '../../api/client';
import type { UploadResult } from '../../api/types';
import { ErrorAlert, Alert } from '../../components/Alert';
import { Table } from '../../components/Table';
import { leadsApi } from './api';

export function LeadUpload({ onUploaded }: { onUploaded: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [result, setResult] = useState<UploadResult>();

  async function upload() {
    const file = input.current?.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try {
      const { data } = await leadsApi.upload(file);
      setResult(data);
      onUploaded();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  async function downloadRejected() {
    if (!result) return;
    const { blob, fileName } = await leadsApi.rejectedCsv(result.uploadId);
    saveBlob(blob, fileName);
  }

  return (
    <section className="card" aria-label="Upload leads">
      <h2 className="card__title">Upload leads</h2>
      <p className="muted">CSV UTF-8 with the header: full_name,national_id,mobile_phone,employer_name (max 500 rows, 2 MB).</p>
      <div className="upload">
        <input ref={input} type="file" accept=".csv,text/csv" aria-label="Lead file" />
        <button type="button" className="btn btn--primary" onClick={upload} disabled={busy}>
          {busy ? 'Uploading...' : 'Upload leads'}
        </button>
      </div>
      <div className="stack section-gap">
        <ErrorAlert error={error} />
        {result && (
          <>
            <Alert kind={result.rejectedRows > 0 ? 'warning' : 'success'}>
              Loaded {result.loadedRows} of {result.totalRows} rows; rejected {result.rejectedRows}.
            </Alert>
            {result.rejectedRows > 0 && (
              <>
                <Table
                  caption="Rejected rows"
                  rows={result.rejected}
                  rowKey={(r) => r.row}
                  columns={[
                    { key: 'row', header: 'Row', render: (r) => r.row },
                    { key: 'name', header: 'Name', render: (r) => r.fullName },
                    { key: 'reason', header: 'Reason', render: (r) => r.reason },
                  ]}
                />
                <div>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={downloadRejected}>
                    Download rejected rows
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
