/** Implements: TC-02, SC-03, API-17, API-18, API-19, LON-F05, BRL-16, BRL-17 */
import { useRef } from 'react';
import { saveBlob } from '../../api/client';
import type { DocumentItem } from '../../api/types';
import { Table } from '../../components/Table';
import { useAction } from '../../hooks/useAction';
import { useAsync } from '../../hooks/useAsync';
import { formatBytes, formatDateTime, humanize } from '../../utils/format';
import { applicationsApi } from './api';
import { DOC_TYPES } from './rules';

interface DocumentsPanelProps {
  applicationId: number;
  canUpload: boolean;
  onChanged?: () => void;
}

export function DocumentsPanel({ applicationId, canUpload, onChanged }: DocumentsPanelProps) {
  const docs = useAsync(() => applicationsApi.documents(applicationId), [applicationId]);
  const { run, busy } = useAction();
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const rows = docs.data?.data ?? [];
  const current = (type: string) => rows.find((d) => d.docType === type && d.isCurrent);

  async function upload(type: string) {
    const file = inputs.current[type]?.files?.[0];
    if (!file) return;
    const ok = await run(() => applicationsApi.uploadDocument(applicationId, type, file), 'Document uploaded');
    if (inputs.current[type]) inputs.current[type]!.value = '';
    if (ok) {
      docs.reload();
      onChanged?.();
    }
  }

  async function download(d: DocumentItem) {
    const { blob, fileName } = await applicationsApi.downloadDocument(applicationId, d.id, d.originalName);
    saveBlob(blob, fileName);
  }

  return (
    <div className="stack">
      {canUpload && (
        <ul className="checklist" aria-label="Mandatory documents">
          {DOC_TYPES.map(({ type, label }) => (
            <li key={type} className="checklist__item">
              <span>
                <strong>{label}</strong> <span className={current(type) ? 'tag tag--ok' : 'tag tag--danger'}>{current(type) ? 'Uploaded' : 'Missing'}</span>
              </span>
              <span className="upload">
                <input ref={(el) => { inputs.current[type] = el; }} type="file" accept=".pdf,.jpg,.jpeg,.png" aria-label={`File for ${label}`} />
                <button type="button" className="btn btn--secondary btn--sm" disabled={busy} onClick={() => upload(type)}>
                  {current(type) ? 'Replace' : 'Upload'}
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Table
        caption="Documents"
        rows={rows}
        rowKey={(d) => d.id}
        loading={docs.loading}
        emptyText="No documents uploaded."
        columns={[
          { key: 'type', header: 'Type', render: (d) => humanize(d.docType) },
          { key: 'name', header: 'File', render: (d) => d.originalName },
          { key: 'size', header: 'Size', render: (d) => formatBytes(d.sizeBytes) },
          { key: 'at', header: 'Uploaded', render: (d) => formatDateTime(d.createdAt) },
          { key: 'cur', header: 'Version', render: (d) => (d.isCurrent ? <span className="tag tag--ok">Current</span> : <span className="tag">Earlier</span>) },
          { key: 'dl', header: '', render: (d) => <button type="button" className="btn btn--ghost btn--sm" onClick={() => download(d)}>Download</button> },
        ]}
      />
    </div>
  );
}
